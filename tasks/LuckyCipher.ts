import { FhevmType } from "@fhevm/hardhat-plugin";
import { task } from "hardhat/config";
import type { TaskArguments } from "hardhat/types";

task("task:address", "Prints the LuckyCipher address").setAction(async function (_taskArguments: TaskArguments, hre) {
  const { deployments } = hre;
  const luckyCipher = await deployments.get("LuckyCipher");
  console.log("LuckyCipher address is " + luckyCipher.address);
});

task("task:buy-ticket", "Buys a ticket with four numbers (comma separated 1-9)")
  .addParam("numbers", "Comma separated numbers like 1,2,3,4")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();

    const luckyCipher = await deployments.get("LuckyCipher");
    const signers = await ethers.getSigners();

    const parsedNumbers = String(taskArguments.numbers)
      .split(",")
      .map((value) => Number(value.trim()));
    if (parsedNumbers.length !== 4 || parsedNumbers.some((value) => !Number.isInteger(value) || value < 1 || value > 9)) {
      throw new Error("numbers must be four integers between 1 and 9");
    }

    const input = fhevm.createEncryptedInput(luckyCipher.address, signers[0].address);
    parsedNumbers.forEach((value) => input.add8(value));
    const encryptedInput = await input.encrypt();

    const contract = await ethers.getContractAt("LuckyCipher", luckyCipher.address);
    const tx = await contract
      .connect(signers[0])
      .buyTicket(encryptedInput.handles as [string, string, string, string], encryptedInput.inputProof, {
        value: ethers.parseEther("0.001"),
      });

    console.log(`Waiting for tx ${tx.hash}...`);
    await tx.wait();
    console.log("Ticket purchased");
  });

task("task:draw", "Draws numbers and updates rewards for the caller").setAction(async function (_taskArguments: TaskArguments, hre) {
  const { ethers, deployments } = hre;
  const luckyCipher = await deployments.get("LuckyCipher");
  const signers = await ethers.getSigners();

  const contract = await ethers.getContractAt("LuckyCipher", luckyCipher.address);
  const tx = await contract.connect(signers[0]).drawAndReward();
  console.log(`Waiting for tx ${tx.hash}...`);
  await tx.wait();
  console.log("Round completed");
});

task("task:decrypt-score", "Decrypts the caller encrypted score")
  .addOptionalParam("address", "Contract address override")
  .setAction(async function (taskArguments: TaskArguments, hre) {
    const { ethers, deployments, fhevm } = hre;
    await fhevm.initializeCLIApi();

    const luckyCipher = taskArguments.address
      ? { address: taskArguments.address as string }
      : await deployments.get("LuckyCipher");

    const signers = await ethers.getSigners();
    const contract = await ethers.getContractAt("LuckyCipher", luckyCipher.address);
    const encryptedScore = await contract.getEncryptedScore(signers[0].address);

    const clearScore = await fhevm.userDecryptEuint(FhevmType.euint64, encryptedScore, luckyCipher.address, signers[0]);
    console.log(`Encrypted score: ${encryptedScore}`);
    console.log(`Clear score    : ${clearScore}`);
  });
