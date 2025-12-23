import { useMemo, useState } from 'react';
import { Contract, parseEther } from 'ethers';
import { useAccount } from 'wagmi';
import { CONTRACT_ABI, CONTRACT_ADDRESS, TICKET_PRICE_ETH } from '../config/contracts';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { useEthersSigner } from '../hooks/useEthersSigner';

export function TicketForm() {
  const { address, isConnected } = useAccount();
  const { instance, isLoading } = useZamaInstance();
  const signerPromise = useEthersSigner();

  const [numbers, setNumbers] = useState<number[]>([1, 2, 3, 4]);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  const canSubmit = useMemo(() => {
    return isConnected && !!address && !!instance && !isEncrypting && !isSubmitting;
  }, [address, instance, isConnected, isEncrypting, isSubmitting]);

  const handleNumberChange = (index: number, value: number) => {
    const safeValue = Math.min(9, Math.max(1, Math.floor(value || 1)));
    setNumbers((prev) => prev.map((n, i) => (i === index ? safeValue : n)));
  };

  const randomizeNumbers = () => {
    setNumbers(Array.from({ length: 4 }, () => Math.floor(Math.random() * 9) + 1));
  };

  const buyTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!instance || !address || !signerPromise) {
      setMessage('Connect your wallet and wait for the FHE client to finish loading.');
      return;
    }

    try {
      setIsEncrypting(true);
      setMessage('Encrypting your choices with Zama relayer...');

      const input = instance.createEncryptedInput(CONTRACT_ADDRESS, address);
      numbers.forEach((value) => input.add8(value));
      const encryptedInput = await input.encrypt();

      setIsEncrypting(false);
      setIsSubmitting(true);
      setMessage('Submitting transaction to lock your ticket...');

      const signer = await signerPromise;
      const luckyCipher = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await luckyCipher.buyTicket(
        encryptedInput.handles as [string, string, string, string],
        encryptedInput.inputProof,
        { value: parseEther(TICKET_PRICE_ETH) },
      );

      setMessage('Waiting for confirmation...');
      await tx.wait();
      setMessage('Ticket purchased! Draw whenever you are ready.');
    } catch (error) {
      console.error(error);
      const reason = error instanceof Error ? error.message : 'Failed to submit ticket';
      setMessage(reason);
    } finally {
      setIsEncrypting(false);
      setIsSubmitting(false);
    }
  };

  return (
    <section className="lc-card">
      <div className="lc-card__header">
        <div>
          <p className="lc-eyebrow">Step 1</p>
          <h2>Pick encrypted numbers</h2>
          <p className="lc-muted">Choose four numbers between 1 and 9. Everything is encrypted before sending.</p>
        </div>
        <button type="button" className="lc-ghost" onClick={randomizeNumbers}>
          Shuffle
        </button>
      </div>

      <form onSubmit={buyTicket} className="lc-form">
        <div className="lc-number-grid">
          {numbers.map((value, index) => (
            <label key={index} className="lc-number-field">
              <span>Ball {index + 1}</span>
              <input
                type="number"
                min={1}
                max={9}
                value={value}
                onChange={(e) => handleNumberChange(index, Number(e.target.value))}
              />
            </label>
          ))}
        </div>

        <div className="lc-actions">
          <div className="lc-price">Ticket: {TICKET_PRICE_ETH} ETH</div>
          <button type="submit" className="lc-primary" disabled={!canSubmit}>
            {isEncrypting ? 'Encrypting...' : isSubmitting ? 'Confirming...' : 'Buy ticket'}
          </button>
        </div>
        <p className="lc-hint">
          Uses `buyTicket` with encrypted inputs; numbers never leave your browser in plaintext.
          {isLoading ? ' Initializing Zama SDK...' : ''}
        </p>
        {message && <div className="lc-toast">{message}</div>}
      </form>
    </section>
  );
}
