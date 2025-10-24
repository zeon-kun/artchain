// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract RoyaltyTokenERC20 is ERC20, Ownable {
    mapping(address => uint256) private _lastClaim;
    mapping(uint256 => uint256) private _periodRevenue;
    mapping(address => uint256) private _lastClaimedPeriod;

    uint256 private _currentPeriod = 1;

    // Events
    event RevenueReceived(uint256 period, uint256 amount);
    event RevenueClaimed(address indexed user, uint256 period, uint256 amount);

    constructor(
        string memory name,
        string memory symbol,
        address initialOwner,
        uint256 initialSuplly
    ) ERC20(name, symbol) Ownable(initialOwner) {
        _mint(initialOwner, initialSuplly);
    }

    /**
     * @dev Receive streaming revenue and make it available for distribution
     */
    function distributeRevenue() external payable {
        require(address(this).balance > 0, "RoyaltyTokenERC20: No revenue to distribute");
        
        uint256 amount = address(this).balance;
        _periodRevenue[_currentPeriod] += amount;

        emit RevenueReceived(_currentPeriod, amount);

        _currentPeriod++;
    }

    /**
     * @dev Claim revenue for a specific period
     * @param period The revenue period to claim
     */
    function claimRevenue(uint256 period) external {
        require(period < _currentPeriod, "RoyaltyTokenERC20: Cannot claim for current or future periods");

        require(_lastClaimedPeriod[msg.sender] < period, "RoyaltyTokenERC20: Already claimed for this period");

        uint256 balance = balanceOf(msg.sender);
        require(balance > 0, "RoyaltyTokenERC20: No tokens held");

        uint256 totalSupply = totalSupply();
        uint256 periodRevenue = _periodRevenue[period];

        uint256 share = (periodRevenue * balance) / totalSupply;
        require(share > 0, "RoyaltyTokenERC20: Share to small to claim");

        _lastClaimedPeriod[msg.sender] = period;

        (bool success,) = payable(msg.sender).call{value: share}("");
        require(success, "RoyaltyTokenERC20: Failed to send ETH");

        emit RevenueClaimed(msg.sender, period, share);
    }

    /**
     * @dev Get available unclaimed revenue for a user
     * @param user The user address
     * @return unclaimedPeriods Array of unclaimed periods
     * @return estimatedTotal Estimated total unclaimed revenue
     */
    function getUnclaimedRevenue(address user) external view returns (
        uint256[] memory unclaimedPeriods,
        uint256 estimatedTotal
    ) {
        uint256 lastClaimed = _lastClaimedPeriod[user];
        uint256 periodsToCheck = _currentPeriod - lastClaimed -1;

        if (periodsToCheck == 0) {
            return (new uint256[](0), 0);
        }

        uint256[] memory periods = new uint256[](periodsToCheck);
        uint256 total = 0;
        uint256 balance = balanceOf(user);
        uint256 supply = totalSupply();

        uint256 idx = 0;
        for (uint256 i = lastClaimed + 1; i < _currentPeriod; i++) {
            periods[idx] = i;
            uint256 share = (_periodRevenue[i] * balance) / supply;
            total += share;
            idx++;
        }
        
        return (periods, total);
    }

    /**
     * @dev Get current period and its revenue
     * @return period Current period
     * @return revenue Revenue in the current period
     */
    function getCurrentPeriodInfo() external view returns (uint256 period, uint256 revenue) {
        return (_currentPeriod, _periodRevenue[_currentPeriod]);
    }
    
    /**
     * @dev Get revenue for a specific period
     * @param period The period to check
     * @return The revenue for the period
     */
    function getPeriodRevenue(uint256 period) external view returns (uint256) {
        return _periodRevenue[period];
    }

    /**
     * @dev Owner can withdraw any ETH accidentally sent to the contract
     * @param amount The amount to withdraw
     */
    function ownerWithdraw(uint256 amount) external onlyOwner {
        require(
            address(this).balance >= amount,
            "RoyaltyTokenERC20: Insufficient balance"
        );
        
        (bool success, ) = payable(owner()).call{value: amount}("");
        require(success, "RoyaltyTokenERC20: Failed to send ETH");
    }

    receive() external payable {}
}