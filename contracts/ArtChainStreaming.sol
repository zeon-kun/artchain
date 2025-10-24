// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./ArtChainRegistry.sol";

/**
 * @title ArtChainStreaming
 * @dev Handles micropayments for music streaming on ArtChain
 */
contract ArtChainStreaming is Ownable {
    ArtChainRegistry public artChainRegistry;

    // Platform fee (in basis points: 100 = 1%)
    uint256 public platformFeeRate = 500; // 5% default

    // fund for traditional music preservation
    address payable public preservationFund;
    uint256 public preservationFeeRate = 100; // 1% debault ygy

    // Events
    event StreamPayment(address indexed listener, uint256 indexed tokenId, uint256 amount);
    event PlatformFeeUpdated(uint256 newRate);
    event PreservationFeeUpdated(uint256 newRate);
    event PreservationFundUpdated(address newFund);

    constructor(address _artChainRegistry, address payable _preservationFund) Ownable(msg.sender) {
        artChainRegistry = ArtChainRegistry(_artChainRegistry);
        preservationFund = _preservationFund;
    }

    /**
     * @dev Process payment for streaming a track
     * @param tokenId Token ID of the track being streamed
     */
    function streamMusic(uint256 tokenId) public payable {
        ArtChainRegistry.MusicMetadata memory metadata = artChainRegistry.getMusicMetadata(tokenId);

        require(msg.value >= metadata.streamRate, "ArtChainStreaming: Insufficient payment");

        // calc fees
        uint256 platformFee = (msg.value * platformFeeRate) / 1000;
        uint256 preservationFee = (msg.value * preservationFeeRate) / 1000;
        uint256 artistPayment = msg.value - platformFee - preservationFee;

        // pay artist process
        (bool artistSuccess, ) = metadata.artistAddress.call{value: artistPayment}("");
        require(artistSuccess, "ArtChainStreaming: Artist payment failed");

        if (preservationFee > 0) {
            (bool preservationSuccess, ) = preservationFund.call{value: preservationFee}("");
            require(preservationSuccess, "ArtChainStreaming: Preservation fund payment failed");
        }

        emit StreamPayment(msg.sender, tokenId, msg.value);
    }
    
    /**
     * @dev Batch stream multiple tracks in one transaction
     * @param tokenIds Array of track IDs to stream
     */
    function batchStreamMusic(uint256[] calldata tokenIds) external payable {
        uint256 totalCost = 0;

        // calc
        for (uint i = 0; i < tokenIds.length; i++) {
            uint256 rate = artChainRegistry.getStreamRate(tokenIds[i]);
            totalCost += rate;
        }
        
        require(msg.value >= totalCost, "ArtChainStreaming: Insufficient payment for batch");

        //process each stream
        uint256 remainingValue = msg.value;
        for (uint i = 0; i < tokenIds.length; i++) {
            uint256 rate = artChainRegistry.getStreamRate(tokenIds[i]);

            uint256 payment = i == tokenIds.length - 1 ? remainingValue : rate;
            
            (bool success,) = address(this).call{value: payment}(
                abi.encodeWithSelector(this.streamMusic.selector, tokenIds[i])
            );
            require(success, "ArtChainStreaming: Failed to process stream");

            remainingValue -= payment;
        }
    }

    /**
     * @dev Update platform fee rate (only owner)
     * @param newRate New platform fee in basis points
     */
    function updatePlatformFee(uint256 newRate) external onlyOwner {
        require(newRate <= 1000, "ArtChainStreaming: Fee cannot exceed 10%");
        platformFeeRate = newRate;
        emit PlatformFeeUpdated(newRate);
    }

    /**
     * @dev Update preservation fee rate (only owner)
     * @param newRate New preservation fee in basis points
     */
    function updatePreservationFee(uint256 newRate) external onlyOwner {
        require(newRate <= 500, "ArtChainStreaming: Fee cannot exceed 5%");
        preservationFeeRate = newRate;
        emit PreservationFeeUpdated(newRate);
    }

    /**
     * @dev Update preservation fund address (only owner)
     * @param newFund New preservation fund address
     */
    function updatePreservationFund(address payable newFund) external onlyOwner {
        preservationFund = newFund;
        emit PreservationFundUpdated(newFund);
    }

    /**
     * @dev Withdraw platform fees (only owner)
     */
    function withdrawPlatformFees() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "ArtChainStreaming: No fees to withdraw");
        
        (bool success,) = payable(owner()).call{value: balance}("");
        require(success, "ArtChainStreaming: Fee withdrawal failed");
    }

    receive() external payable {}
}