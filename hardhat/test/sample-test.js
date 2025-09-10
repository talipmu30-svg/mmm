const { expect } = require('chai');

describe('HealthRecord', function () {
  it('should add and read record', async function () {
    const [owner] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory('HealthRecord');
    const c = await Factory.deploy();
    await c.waitForDeployment();
    const data = ethers.keccak256(ethers.toUtf8Bytes('sample'));
    await c.addRecord(data);
    const rec = await c.getRecord(data);
    expect(rec[0]).to.equal(data);
  });
});
