// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract HealthRecord {
    struct Item {
        bytes32 dataHash;
        uint256 timestamp;
        address addedBy;
    }

    mapping(bytes32 => Item) public records;
    event RecordAdded(bytes32 indexed dataHash, uint256 timestamp, address indexed addedBy);

    function addRecord(bytes32 dataHash) public {
        require(dataHash != bytes32(0), "invalid hash");
        require(records[dataHash].timestamp == 0, "already exists");
        records[dataHash] = Item({ dataHash: dataHash, timestamp: block.timestamp, addedBy: msg.sender });
        emit RecordAdded(dataHash, block.timestamp, msg.sender);
    }

    function getRecord(bytes32 dataHash) public view returns (bytes32, uint256, address) {
        Item memory it = records[dataHash];
        return (it.dataHash, it.timestamp, it.addedBy);
    }
}
