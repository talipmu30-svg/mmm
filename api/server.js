require('dotenv').config();
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const { ethers } = require('ethers');
const crypto = require('crypto');

const app = express();
app.use(express.json({limit: '2mb'}));

const cfg = {
  port: process.env.PORT || 3000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/health',
  rpcUrl: process.env.RPC_URL || 'http://127.0.0.1:8545',
  contractAddress: process.env.CONTRACT_ADDRESS || '',
  aesKeyB64: process.env.AES_KEY_BASE64 || ''
};

if (!cfg.contractAddress || cfg.contractAddress.includes('REPLACE')) {
  console.warn('Warning: CONTRACT_ADDRESS not set in .env — set it to the address printed by the deploy script.');
}

function ensureKey() {
  if (cfg.aesKeyB64 && cfg.aesKeyB64.length>0) return Buffer.from(cfg.aesKeyB64,'base64');
  // generate ephemeral key (for demo only; will not persist)
  const k = crypto.randomBytes(32);
  console.log('Generated ephemeral AES key (not persisted). For persistent encryption set AES_KEY_BASE64 in .env');
  return k;
}
const AES_KEY = ensureKey();

function encryptJSON(obj) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);
  const plaintext = Buffer.from(JSON.stringify(obj),'utf8');
  const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: enc.toString('base64')
  };
}

function decryptJSON(payload) {
  const iv = Buffer.from(payload.iv,'base64');
  const tag = Buffer.from(payload.tag,'base64');
  const enc = Buffer.from(payload.data,'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return JSON.parse(dec.toString('utf8'));
}

const provider = new ethers.JsonRpcProvider(cfg.rpcUrl);

const abi = [
  "function addRecord(bytes32 dataHash) public",
  "function getRecord(bytes32) public view returns (bytes32,uint256,address)"
];

async function getContract() {
  if (!cfg.contractAddress || cfg.contractAddress.includes('REPLACE')) throw new Error('contract address not configured');
  const signer = provider.getSigner(0); // assumes hardhat node with unlocked accounts
  return new ethers.Contract(cfg.contractAddress, abi, signer);
}

app.get('/health', (_req,res)=>res.json({ok:true}));

app.post('/records', async (req,res)=>{
  try {
    const body = req.body;
    const client = new MongoClient(cfg.mongoUri);
    await client.connect();
    const col = client.db().collection('records');
    const enc = encryptJSON(body);
    const r = await col.insertOne({ enc, createdAt: new Date() });
    const id = r.insertedId.toString();
    // compute sha256 of original JSON
    const hash = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
    const dataHash = '0x'+hash;
    // write to chain
    const contract = await getContract();
    const tx = await contract.addRecord(dataHash);
    const receipt = await tx.wait();
    await client.close();
    res.json({ ok:true, id, dataHash, txHash: receipt?.transactionHash || receipt?.hash || null });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.post('/records/verify', async (req,res)=>{
  try {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'id required' });
    const client = new MongoClient(cfg.mongoUri);
    await client.connect();
    const col = client.db().collection('records');
    const doc = await col.findOne({ _id: new ObjectId(id) });
    if (!doc) { await client.close(); return res.status(404).json({ error: 'not found' }); }
    const original = decryptJSON(doc.enc);
    const hash = crypto.createHash('sha256').update(JSON.stringify(original)).digest('hex');
    const dataHash = '0x'+hash;
    const contract = await getContract();
    const onchain = await contract.getRecord(dataHash);
    await client.close();
    res.json({ ok:true, id, dataHash, onchain });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.get('/records/:id', async (req,res)=>{
  try {
    const id = req.params.id;
    const client = new MongoClient(cfg.mongoUri);
    await client.connect();
    const col = client.db().collection('records');
    const doc = await col.findOne({ _id: new ObjectId(id) });
    await client.close();
    if (!doc) return res.status(404).json({ error: 'not found' });
    const original = decryptJSON(doc.enc);
    res.json({ ok:true, id, record: original, createdAt: doc.createdAt });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

const port = cfg.port;
app.listen(port, ()=>console.log('API listening on', port));
