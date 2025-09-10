# Health Blockchain Demo (Hardhat local + MongoDB)
This demo provides a minimal, easy-to-run blockchain proof-of-concept for storing SHA-256 hashes of health records on-chain while keeping the full records off-chain in MongoDB.

## What is included
- `docker-compose.yml` — MongoDB service
- `contracts/HealthRecord.sol` — Solidity contract that stores record hashes and timestamps
- `hardhat/` — Hardhat project to compile and deploy the contract
- `api/` — Node.js + Express API to add records (stores encrypted record in MongoDB, writes hash to blockchain) and verify them

## Quick start (minimal steps)
1. Install prerequisites:
   - Node.js (16+), npm
   - Docker & Docker Compose

2. Start MongoDB:
```bash
docker compose up -d
```

3. Start Hardhat node (in a new terminal):
```bash
cd hardhat
npm install
npx hardhat node
```
Leave the node running.

4. Deploy the contract (in another terminal):
```bash
cd hardhat
# compile
npx hardhat compile
# deploy to the running local node
npx hardhat run scripts/deploy.js --network localhost
```
Copy the deployed contract address printed in the terminal.

5. Configure and start the API:
```bash
cd api
npm install
# create a .env from .env.example and set CONTRACT_ADDRESS to the deployed address
cp .env.example .env
# edit .env and set CONTRACT_ADDRESS and optionally AES_KEY_BASE64 (auto-generated fallback exists)
npm run dev
```

6. Test the API:
- Add a record:
POST http://localhost:3000/records
JSON body:
{
  "patientId": "PT-001",
  "name": "Ali Veli",
  "diagnosis": "Hypertension",
  "labResult": {"test":"CRP","value":3.1}
}

- Verify:
POST http://localhost:3000/records/verify
JSON body:
{
  "id": "<mongo_inserted_id_from_add_response>"
}

## Notes
- This demo uses a local Hardhat node (not a production Quorum or Besu network). It's intentionally simple so you can run it on your laptop.
- Off-chain data is stored in MongoDB (not encrypted by default). For demo, API supports AES-256-GCM; provide AES_KEY_BASE64 in `.env` for strong encryption.
- For a production permissioned Quorum/Besu network, swap the blockchain layer and adapt deployment scripts.
