const { Connection, PublicKey, clusterApiUrl } = require('@solana/web3.js');
const { isValidSolanaAddress } = require('../utils/solana');

const SIGNATURE_REGEX = /^[1-9A-HJ-NP-Za-km-z]{64,96}$/;

const getConnection = () => {
  const network = process.env.SOLANA_NETWORK || 'devnet';
  const endpoint = process.env.SOLANA_RPC_URL || clusterApiUrl(network);
  return new Connection(endpoint, 'confirmed');
};

// POST /api/verify-tx
const verifyTx = async (req, res) => {
  try {
    const signature = req.body?.signature || req.query?.signature;
    const expectedWallet =
      req.body?.expectedWallet ||
      req.query?.expectedWallet ||
      process.env.SOLANA_EXPECTED_WALLET;

    if (!signature || typeof signature !== 'string') {
      return res.status(400).json({
        verified: false,
        error: 'Missing required field: signature',
      });
    }

    if (!SIGNATURE_REGEX.test(signature)) {
      return res.status(400).json({
        verified: false,
        error: 'Invalid Solana transaction signature format',
      });
    }

    if (expectedWallet && !isValidSolanaAddress(expectedWallet)) {
      return res.status(400).json({
        verified: false,
        error: 'Invalid expectedWallet address',
      });
    }

    const connection = getConnection();
    const network = process.env.SOLANA_NETWORK || 'devnet';

    const tx = await connection.getTransaction(signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });

    if (!tx) {
      return res.status(404).json({
        verified: false,
        exists: false,
        network,
        signature,
        error: 'Transaction not found on ' + network,
      });
    }

    const success = !tx.meta?.err;

    const accountKeys = tx.transaction.message
      .getAccountKeys({ accountKeysFromLookups: tx.meta?.loadedAddresses })
      .keySegments()
      .flat()
      .map(k => k.toBase58());

    const walletInvolved = expectedWallet ? accountKeys.includes(expectedWallet) : null;

    const verified = success && (expectedWallet ? walletInvolved === true : true);

    return res.status(200).json({
      verified,
      exists: true,
      success,
      network,
      signature,
      slot: tx.slot,
      blockTime: tx.blockTime,
      fee: tx.meta?.fee ?? null,
      expectedWallet: expectedWallet || null,
      walletInvolved,
      accountKeys,
      error: tx.meta?.err || null,
    });
  } catch (err) {
    console.error('verifyTx error:', err);
    return res.status(500).json({
      verified: false,
      error: 'Internal error verifying transaction',
      details: err.message,
    });
  }
};

module.exports = { verifyTx };
