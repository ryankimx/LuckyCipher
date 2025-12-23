import { useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { CONTRACT_ABI, CONTRACT_ADDRESS } from '../config/contracts';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { useEthersSigner } from '../hooks/useEthersSigner';

const zeroHandle = '0x' + '0'.repeat(64);

export function ScorePanel() {
  const { address, isConnected } = useAccount();
  const { instance } = useZamaInstance();
  const signerPromise = useEthersSigner();

  const [status, setStatus] = useState('');
  const [decryptedScore, setDecryptedScore] = useState<bigint | null>(null);
  const [decryptedReward, setDecryptedReward] = useState<bigint | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const { data: encryptedScore, refetch: refetchScore } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getEncryptedScore',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: lastReward, refetch: refetchReward } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getLastReward',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const decryptScore = async () => {
    if (!instance || !address || !signerPromise) {
      setStatus('Connect your wallet and wait for the encryption client.');
      return;
    }
    if (!encryptedScore || encryptedScore === zeroHandle) {
      setStatus('Play a round to earn encrypted points first.');
      return;
    }

    const handles = [encryptedScore as string];
    if (lastReward && lastReward !== zeroHandle) {
      handles.push(lastReward as string);
    }

    setIsDecrypting(true);
    setStatus('Requesting user decryption for your score...');

    try {
      const keypair = instance.generateKeypair();
      const startTimeStamp = Math.floor(Date.now() / 1000).toString();
      const durationDays = '7';
      const contractAddresses = [CONTRACT_ADDRESS];
      const handleContractPairs = handles.map((handle) => ({
        handle,
        contractAddress: CONTRACT_ADDRESS,
      }));

      const eip712 = instance.createEIP712(keypair.publicKey, contractAddresses, startTimeStamp, durationDays);
      const signer = await signerPromise;
      const signature = await signer.signTypedData(
        eip712.domain,
        { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
        eip712.message
      );

      const response = await instance.userDecrypt(
        handleContractPairs,
        keypair.privateKey,
        keypair.publicKey,
        signature.replace('0x', ''),
        contractAddresses,
        address,
        startTimeStamp,
        durationDays
      );

      setDecryptedScore(BigInt(response[handles[0]]));
      if (handles[1]) {
        setDecryptedReward(BigInt(response[handles[1]]));
      }
      setStatus('Decryption complete.');
    } catch (error) {
      console.error(error);
      const reason = error instanceof Error ? error.message : 'Failed to decrypt score';
      setStatus(reason);
    } finally {
      setIsDecrypting(false);
      await Promise.all([refetchScore(), refetchReward()]);
    }
  };

  return (
    <section className="lc-card">
      <div className="lc-card__header">
        <div>
          <p className="lc-eyebrow">Step 3</p>
          <h2>Your encrypted rewards</h2>
          <p className="lc-muted">
            Scores stay encrypted on-chain. Decrypt locally to check your totals whenever you like.
          </p>
        </div>
        <button className="lc-primary" type="button" onClick={decryptScore} disabled={!isConnected || isDecrypting}>
          {isDecrypting ? 'Decrypting...' : 'Decrypt my score'}
        </button>
      </div>

      <div className="lc-score-row">
        <div>
          <p className="lc-label">Encrypted score handle</p>
          <code className="lc-handle">
            {encryptedScore && encryptedScore !== zeroHandle ? (encryptedScore as string).slice(0, 12) + '…' : '—'}
          </code>
        </div>
        <div>
          <p className="lc-label">Last reward handle</p>
          <code className="lc-handle">
            {lastReward && lastReward !== zeroHandle ? (lastReward as string).slice(0, 12) + '…' : '—'}
          </code>
        </div>
      </div>

      {decryptedScore !== null && (
        <div className="lc-result">
          <div>
            <p className="lc-label">Total points</p>
            <p className="lc-number">{decryptedScore.toString()}</p>
          </div>
          <div>
            <p className="lc-label">Last reward</p>
            <p className="lc-number">{decryptedReward !== null ? decryptedReward.toString() : '—'}</p>
          </div>
        </div>
      )}

      <div className="lc-note">
        <p className="lc-label">How it works</p>
        <p className="lc-muted">
          Draws are powered by FHE randomness and ACL permissions. You decrypt with your key; the contract never sees
          your clear numbers.
        </p>
      </div>

      {status && <div className="lc-toast">{status}</div>}
    </section>
  );
}
