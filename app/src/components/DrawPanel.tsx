import { useState } from 'react';
import { Contract } from 'ethers';
import { useAccount, useReadContract } from 'wagmi';
import { CONTRACT_ABI, CONTRACT_ADDRESS } from '../config/contracts';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { useEthersSigner } from '../hooks/useEthersSigner';

function truncate(handle?: string) {
  if (!handle) return '—';
  return `${handle.slice(0, 8)}…${handle.slice(-6)}`;
}

export function DrawPanel() {
  const { address, isConnected } = useAccount();
  const signerPromise = useEthersSigner();
  const { instance } = useZamaInstance();

  const [status, setStatus] = useState('');
  const [decryptedDraw, setDecryptedDraw] = useState<number[] | null>(null);
  const [decryptedTicket, setDecryptedTicket] = useState<number[] | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const { data: hasTicket, refetch: refetchTicketStatus } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'hasActiveTicket',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const {
    data: currentTicket,
    refetch: refetchTicket,
  } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getTicket',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const {
    data: lastDraw,
    refetch: refetchDraw,
  } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getLastDraw',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const decryptHandles = async (handles: readonly string[], onDone: (values: number[]) => void) => {
    if (!instance || !address || !signerPromise) {
      setStatus('Connect wallet and wait for encryption client.');
      return;
    }

    setIsDecrypting(true);
    setStatus('Requesting user decryption for encrypted values...');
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

      const plain = handleContractPairs.map(({ handle }) => Number(response[handle]));
      onDone(plain);
      setStatus('Decryption complete.');
    } catch (error) {
      console.error(error);
      const reason = error instanceof Error ? error.message : 'Failed to decrypt values';
      setStatus(reason);
    } finally {
      setIsDecrypting(false);
    }
  };

  const triggerDraw = async () => {
    if (!isConnected || !address) {
      setStatus('Connect your wallet first.');
      return;
    }
    if (!signerPromise) {
      setStatus('Wallet signer unavailable.');
      return;
    }
    if (!hasTicket) {
      setStatus('Purchase a ticket before drawing.');
      return;
    }

    try {
      setStatus('Drawing encrypted numbers...');
      const signer = await signerPromise;
      const luckyCipher = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await luckyCipher.drawAndReward();
      await tx.wait();
      setStatus('Draw completed. Decrypt to reveal the outcome.');
      await Promise.all([refetchDraw(), refetchTicket(), refetchTicketStatus()]);
    } catch (error) {
      console.error(error);
      const reason = error instanceof Error ? error.message : 'Draw failed';
      setStatus(reason);
    }
  };

  return (
    <section className="lc-card">
      <div className="lc-card__header">
        <div>
          <p className="lc-eyebrow">Step 2</p>
          <h2>Start the draw</h2>
          <p className="lc-muted">
            Generates four encrypted random numbers and updates your encrypted score on-chain.
          </p>
        </div>
        <button type="button" className="lc-primary" onClick={triggerDraw} disabled={!hasTicket || !isConnected}>
          {hasTicket ? 'Draw now' : 'Buy a ticket first'}
        </button>
      </div>

      <div className="lc-grid-rows">
        <div className="lc-mini-card">
          <div className="lc-mini-card__header">
            <span>Your encrypted ticket</span>
            {currentTicket ? <span className="lc-tag">stored</span> : null}
          </div>
          <div className="lc-handle-row">
            {(currentTicket as string[] | undefined)?.map((handle, idx) => (
              <code key={idx} className="lc-handle">
                {truncate(handle)}
              </code>
            )) || <span className="lc-muted">No ticket yet</span>}
          </div>
          <div className="lc-actions">
            <button
              type="button"
              className="lc-ghost"
              onClick={() => currentTicket && decryptHandles(currentTicket as readonly string[], setDecryptedTicket)}
              disabled={!currentTicket || isDecrypting}
            >
              Decrypt ticket
            </button>
            {decryptedTicket && (
              <div className="lc-pill">
                {decryptedTicket.map((n, idx) => (
                  <span key={idx} className="lc-number-pill">
                    {n}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lc-mini-card">
          <div className="lc-mini-card__header">
            <span>Last draw</span>
            {lastDraw ? <span className="lc-tag lc-tag--accent">latest</span> : null}
          </div>
          <div className="lc-handle-row">
            {(lastDraw as string[] | undefined)?.map((handle, idx) => (
              <code key={idx} className="lc-handle">
                {truncate(handle)}
              </code>
            )) || <span className="lc-muted">Draw to see encrypted numbers</span>}
          </div>
          <div className="lc-actions">
            <button
              type="button"
              className="lc-ghost"
              onClick={() => lastDraw && decryptHandles(lastDraw as readonly string[], setDecryptedDraw)}
              disabled={!lastDraw || isDecrypting}
            >
              Decrypt draw
            </button>
            {decryptedDraw && (
              <div className="lc-pill">
                {decryptedDraw.map((n, idx) => (
                  <span key={idx} className="lc-number-pill">
                    {n}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {status && <div className="lc-toast">{status}</div>}
    </section>
  );
}
