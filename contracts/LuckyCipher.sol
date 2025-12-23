// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint8, euint64, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title LuckyCipher
/// @notice Four-number encrypted lottery game that rewards matching draws with encrypted points.
contract LuckyCipher is ZamaEthereumConfig {
    uint256 public constant TICKET_PRICE = 0.001 ether;

    struct Ticket {
        euint8[4] numbers;
        bool active;
    }

    mapping(address => Ticket) private tickets;
    mapping(address => euint64) private encryptedScores;
    mapping(address => euint8[4]) private lastDraws;
    mapping(address => euint64) private lastRewards;

    event TicketPurchased(address indexed player, euint8[4] encryptedNumbers);
    event RoundPlayed(address indexed player, euint8[4] encryptedDraw, euint64 encryptedReward);

    /// @notice Purchase a ticket with four encrypted numbers between 1 and 9 (inclusive).
    /// @param encryptedNumbers Four encrypted numbers provided by the player.
    /// @param inputProof Input proof generated off-chain.
    function buyTicket(externalEuint8[4] calldata encryptedNumbers, bytes calldata inputProof) external payable {
        require(msg.value == TICKET_PRICE, "Invalid ticket price");

        Ticket storage ticket = tickets[msg.sender];
        for (uint256 i = 0; i < 4; i++) {
            ticket.numbers[i] = FHE.fromExternal(encryptedNumbers[i], inputProof);
        }
        ticket.active = true;

        _allowTicket(ticket, msg.sender);

        emit TicketPurchased(msg.sender, ticket.numbers);
    }

    /// @notice Draw four encrypted random numbers and reward the caller if they match their ticket.
    /// @dev One draw per purchased ticket. Buying a new ticket is required for the next draw.
    function drawAndReward() external {
        Ticket storage ticket = tickets[msg.sender];
        require(ticket.active, "No active ticket");

        euint8[4] memory draw = _generateDraw();
        lastDraws[msg.sender] = draw;
        _allowDraw(draw, msg.sender);

        euint8 matchCount = _countMatches(ticket.numbers, draw);
        euint64 reward = _calculateReward(matchCount);
        lastRewards[msg.sender] = reward;

        encryptedScores[msg.sender] = FHE.add(encryptedScores[msg.sender], reward);

        FHE.allowThis(encryptedScores[msg.sender]);
        FHE.allow(encryptedScores[msg.sender], msg.sender);
        FHE.allowThis(reward);
        FHE.allow(reward, msg.sender);

        ticket.active = false;

        emit RoundPlayed(msg.sender, draw, reward);
    }

    /// @notice Check if a player has an active ticket.
    function hasActiveTicket(address player) external view returns (bool) {
        return tickets[player].active;
    }

    /// @notice Get the encrypted numbers of a player's current ticket.
    function getTicket(address player) external view returns (euint8[4] memory) {
        return tickets[player].numbers;
    }

    /// @notice Get the encrypted numbers from the last draw for a player.
    function getLastDraw(address player) external view returns (euint8[4] memory) {
        return lastDraws[player];
    }

    /// @notice Get the player's total encrypted score.
    function getEncryptedScore(address player) external view returns (euint64) {
        return encryptedScores[player];
    }

    /// @notice Get the encrypted reward from the last round for a player.
    function getLastReward(address player) external view returns (euint64) {
        return lastRewards[player];
    }

    function _generateDraw() private returns (euint8[4] memory draw) {
        euint8 offset = FHE.asEuint8(1);
        for (uint256 i = 0; i < 4; i++) {
            // Use an unbounded random value and constrain it into 0-8 before shifting into 1-9.
            euint8 randomValue = FHE.randEuint8();
            draw[i] = FHE.add(FHE.rem(randomValue, 9), offset);
        }
    }

    function _countMatches(euint8[4] memory ticket, euint8[4] memory draw) private returns (euint8) {
        euint8 count = FHE.asEuint8(0);
        for (uint256 i = 0; i < 4; i++) {
            ebool eq = FHE.eq(ticket[i], draw[i]);
            count = FHE.add(count, FHE.asEuint8(eq));
        }
        return count;
    }

    function _calculateReward(euint8 matchCount) private returns (euint64) {
        euint64 zero = FHE.asEuint64(0);
        euint64 hundred = FHE.asEuint64(100);
        euint64 thousand = FHE.asEuint64(1000);
        euint64 million = FHE.asEuint64(1_000_000);

        ebool fourMatches = FHE.eq(matchCount, FHE.asEuint8(4));
        ebool atLeastTwo = FHE.ge(matchCount, FHE.asEuint8(2));
        ebool exactlyOne = FHE.eq(matchCount, FHE.asEuint8(1));

        euint64 baseReward = FHE.select(atLeastTwo, thousand, FHE.select(exactlyOne, hundred, zero));
        return FHE.select(fourMatches, million, baseReward);
    }

    function _allowTicket(Ticket storage ticket, address player) private {
        for (uint256 i = 0; i < 4; i++) {
            FHE.allowThis(ticket.numbers[i]);
            FHE.allow(ticket.numbers[i], player);
        }
    }

    function _allowDraw(euint8[4] memory draw, address player) private {
        for (uint256 i = 0; i < 4; i++) {
            FHE.allowThis(draw[i]);
            FHE.allow(draw[i], player);
        }
    }

}
