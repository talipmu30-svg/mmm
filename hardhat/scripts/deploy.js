async function main() {
  const [deployer] = await ethers.getSigners();
  console.log('Deploying contracts with the account:', deployer.address);

  const Factory = await ethers.getContractFactory('HealthRecord');
  const contract = await Factory.deploy();
  await contract.waitForDeployment();
  console.log('HealthRecord deployed to:', await contract.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
