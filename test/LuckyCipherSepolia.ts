import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";
import { deployments, ethers, fhevm } from "hardhat";
import { LuckyCipher } from "../types";

type Signers = {
  alice: HardhatEthersSigner;
};

describe("LuckyCipherSepolia", function () {
  let signers: Signers;
  let luckyCipherContract: LuckyCipher;
  let luckyCipherAddress: string;

  before(async function () {
    if (fhevm.isMock) {
      console.warn("This hardhat test suite can only run on Sepolia Testnet");
      this.skip();
    }

    try {
      const luckyCipherDeployment = await deployments.get("LuckyCipher");
      luckyCipherAddress = luckyCipherDeployment.address;
      luckyCipherContract = await ethers.getContractAt("LuckyCipher", luckyCipherDeployment.address);
    } catch (e) {
      (e as Error).message += ". Call 'npx hardhat deploy --network sepolia' first.";
      throw e;
    }

    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { alice: ethSigners[0] };
  });

  it("reads the encrypted score", async function () {
    this.timeout(4 * 40000);

    const encryptedScore = await luckyCipherContract.getEncryptedScore(signers.alice.address);

    if (encryptedScore === ethers.ZeroHash) {
      expect(encryptedScore).to.eq(ethers.ZeroHash);
      return;
    }

    const clearScore = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encryptedScore,
      luckyCipherAddress,
      signers.alice,
    );

    expect(clearScore >= 0n).to.eq(true);
  });
});
