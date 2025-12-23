# LuckyCipher

LuckyCipher is a fully homomorphic encrypted, four-number lottery dapp that keeps players' numbers, draws, and scores
private on-chain while still being verifiable and auditable.

## Overview

LuckyCipher lets a player buy a ticket with four numbers (1-9) using encrypted inputs. The contract generates four
encrypted random numbers, compares them position-by-position, and awards encrypted points based on the number of
matches. Players can then decrypt their encrypted score in the frontend.

## What Problem It Solves

- Protects player privacy: chosen numbers are never revealed in plaintext.
- Preserves fairness: draws happen on-chain with encrypted randomness and are not influenced by off-chain operators.
- Enables verifiability: all logic is on-chain, deterministic, and auditable.
- Keeps rewards private: scores remain encrypted on-chain and are only decrypted by the player.

## Advantages

- End-to-end confidentiality for inputs, outputs, and rewards using Zama FHEVM.
- Simple rules that are transparent and deterministic for every player.
- No off-chain custody of player data or scores.
- Clear separation of concerns between contract logic and frontend decryption.
- Designed to be easy to test, deploy, and extend.

## Core Gameplay Rules

- Ticket price: `0.001 ETH`.
- Each ticket contains exactly four numbers in the range 1-9 (inclusive).
- Matching is positional: index 0 compares to index 0, index 1 to index 1, etc.
- One draw per ticket. After a draw, the ticket is inactive and a new ticket is required for the next round.
- Rewards are points, stored as encrypted `euint64` values.

Reward table:

- 0 matches: 0 points
- 1 match: 100 points
- 2 or 3 matches: 1,000 points
- 4 matches: 1,000,000 points

## How It Works (End to End)

1. Player selects four numbers (1-9) in the frontend.
2. The frontend encrypts the numbers using Zama FHEVM tooling and submits them to the contract.
3. The contract stores encrypted ticket numbers and marks the ticket as active.
4. When the player starts the draw, the contract generates four encrypted random numbers using `FHE.randEuint8`.
5. The contract counts positional matches between the encrypted ticket and the encrypted draw.
6. The contract calculates an encrypted reward and adds it to the player's encrypted score.
7. The frontend reads the encrypted score and triggers decryption via the Zama relayer.

## Smart Contract Details

Contract: `contracts/LuckyCipher.sol`

- `buyTicket(externalEuint8[4], bytes)` takes encrypted inputs and requires exactly `0.001 ETH`.
- `drawAndReward()` generates encrypted randomness, computes encrypted rewards, and updates scores.
- `getTicket(address)`, `getLastDraw(address)`, `getEncryptedScore(address)`, `getLastReward(address)` return encrypted
  data for a specified player address.
- Contract uses `FHE.allow` so the player can read and decrypt their own encrypted data.
- View methods always take an explicit `address` parameter to avoid using `msg.sender` in views.

## Frontend Details

Frontend lives in `app/` and must be built on top of the existing codebase.

- React + Vite UI with RainbowKit for wallet connectivity.
- `viem` for contract reads, `ethers` for contract writes.
- Uses the Zama relayer SDK to decrypt encrypted scores for the user.
- No Tailwind CSS.
- No frontend environment variables.
- No localstorage usage.
- No `localhost` network for frontend connections.
- Do not use `.json` files inside the frontend.
- Do not import files from the repository root.
- ABI must come from `deployments/sepolia` and be copied into the frontend.

## Tech Stack

Smart contracts and tooling:

- Solidity 0.8.24
- Hardhat + hardhat-deploy
- Zama FHEVM (`@fhevm/solidity`)
- TypeScript for tasks and tests

Frontend:

- React 19 + Vite
- RainbowKit + wagmi
- viem (reads) + ethers (writes)
- Zama relayer SDK for decryption

## Repository Structure

```
contracts/     Smart contract source files
deploy/        Deployment scripts
deployments/   Deployment artifacts (including ABI for sepolia)
tasks/         Hardhat tasks
test/          Hardhat tests
app/           Frontend (React + Vite)
```

## Setup and Usage

Prerequisites:

- Node.js 20+
- npm 7+
- An Ethereum wallet with a Sepolia account funded for testing

Install dependencies:

```bash
npm install
```

Compile contracts:

```bash
npm run compile
```

Run tests:

```bash
npm run test
```

Run tasks:

```bash
npx hardhat task:address --network sepolia
npx hardhat task:buy-ticket --numbers "1,2,3,4" --network sepolia
npx hardhat task:draw --network sepolia
npx hardhat task:decrypt-score --network sepolia
```

### Local Deployment (Required Before Sepolia)

1. Start a local node:

```bash
npm run chain
```

2. Deploy locally:

```bash
npm run deploy:localhost
```

### Sepolia Deployment

Deployment must use a private key (no mnemonic).

1. Create a `.env` in the repository root with:

```bash
PRIVATE_KEY=your_private_key
INFURA_API_KEY=your_infura_project_id
ETHERSCAN_API_KEY=optional_for_verification
```

2. Deploy to Sepolia:

```bash
npm run deploy:sepolia
```

3. Optional verification:

```bash
npm run verify:sepolia -- <CONTRACT_ADDRESS>
```

## Security and Privacy Notes

- Ticket numbers, draws, and scores are encrypted on-chain at all times.
- Players can decrypt only their own encrypted values using the relayer flow.
- Reward logic is deterministic and fully on-chain.
- This project provides points, not token or ETH payouts.

## Future Roadmap

- Multi-ticket support with batch draws.
- Additional reward tiers or bonus mechanics.
- Gas optimizations for encrypted comparisons.
- Richer gameplay analytics with privacy-preserving stats.
- Multi-chain deployment (additional testnets and mainnets).
- Comprehensive security review and documentation updates.

## License

BSD-3-Clause-Clear. See `LICENSE`.
