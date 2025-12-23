import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;

  const deployedLuckyCipher = await deploy("LuckyCipher", {
    from: deployer,
    log: true,
  });

  console.log(`LuckyCipher contract: `, deployedLuckyCipher.address);
};
export default func;
func.id = "deploy_luckyCipher"; // id required to prevent reexecution
func.tags = ["LuckyCipher"];
