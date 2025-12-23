import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { LuckyCipher, LuckyCipher__factory } from "../types";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("LuckyCipher")) as LuckyCipher__factory;
  const luckyCipherContract = (await factory.deploy()) as LuckyCipher;
  const luckyCipherAddress = await luckyCipherContract.getAddress();

  return { luckyCipherContract, luckyCipherAddress };
}

describe("LuckyCipher", function () {
  let signers: Signers;
  let luckyCipherContract: LuckyCipher;
  let luckyCipherAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1] };
  });

  beforeEach(async function () {
    if (!fhevm.isMock) {
      console.warn("This hardhat test suite requires the mock FHEVM environment");
      this.skip();
    }

    ({ luckyCipherContract, luckyCipherAddress } = await deployFixture());
  });

  it("rejects ticket purchase with wrong value", async function () {
    const encryptedInput = await fhevm
      .createEncryptedInput(luckyCipherAddress, signers.alice.address)
      .add8(1)
      .add8(2)
      .add8(3)
      .add8(4)
      .encrypt();

    await expect(
      luckyCipherContract
        .connect(signers.alice)
        .buyTicket(encryptedInput.handles as [string, string, string, string], encryptedInput.inputProof, {
          value: ethers.parseEther("0.0001"),
        }),
    ).to.be.revertedWith("Invalid ticket price");
  });

  it("buys a ticket, draws numbers, and updates encrypted rewards", async function () {
    const chosenNumbers = [1, 2, 3, 4];
    const encryptedInput = await fhevm
      .createEncryptedInput(luckyCipherAddress, signers.alice.address)
      .add8(chosenNumbers[0])
      .add8(chosenNumbers[1])
      .add8(chosenNumbers[2])
      .add8(chosenNumbers[3])
      .encrypt();

    const buyTx = await luckyCipherContract
      .connect(signers.alice)
      .buyTicket(encryptedInput.handles as [string, string, string, string], encryptedInput.inputProof, {
        value: ethers.parseEther("0.001"),
      });
    await buyTx.wait();

    expect(await luckyCipherContract.hasActiveTicket(signers.alice.address)).to.eq(true);

    const drawTx = await luckyCipherContract.connect(signers.alice).drawAndReward();
    await drawTx.wait();

    expect(await luckyCipherContract.hasActiveTicket(signers.alice.address)).to.eq(false);

    const encryptedDraw = await luckyCipherContract.getLastDraw(signers.alice.address);
    const decryptedDraw: number[] = [];
    for (let i = 0; i < encryptedDraw.length; i++) {
      const value = await fhevm.userDecryptEuint(
        FhevmType.euint8,
        encryptedDraw[i],
        luckyCipherAddress,
        signers.alice,
      );
      decryptedDraw.push(Number(value));
    }

    const matchCount = decryptedDraw.reduce((acc, drawValue, index) => {
      return acc + (drawValue === chosenNumbers[index] ? 1 : 0);
    }, 0);

    const expectedReward =
      matchCount === 4 ? 1_000_000n : matchCount >= 2 ? 1_000n : matchCount === 1 ? 100n : 0n;

    const encryptedScore = await luckyCipherContract.getEncryptedScore(signers.alice.address);
    const clearScore = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      luckyCipherAddress,
      signers.alice,
    );
    expect(clearScore).to.eq(expectedReward);

    const encryptedReward = await luckyCipherContract.getLastReward(signers.alice.address);
    const clearReward = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedReward,
      luckyCipherAddress,
      signers.alice,
    );
    expect(clearReward).to.eq(expectedReward);
  });
});
