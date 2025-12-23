import { useAccount } from 'wagmi';
import { Header } from './Header';
import { TicketForm } from './TicketForm';
import { DrawPanel } from './DrawPanel';
import { ScorePanel } from './ScorePanel';

import '../styles/LuckyCipherApp.css';

export function LuckyCipherApp() {
  const { address, isConnected } = useAccount();
  const needsDeployment = false;

  return (
    <div className="lc-shell">
      <Header />

      <section className="lc-hero">
        <div className="lc-hero__text">
          <p className="lc-pill">Sepolia · Zama FHE</p>
          <h1>LuckyCipher encrypted lottery</h1>
          <p className="lc-lead">
            Pick four numbers between 1 and 9, keep them fully encrypted, and draw against Zama FHE random numbers.
            Every match boosts your encrypted score without revealing what you played.
          </p>
          <div className="lc-hero__status">
            <span className="lc-dot" />
            {isConnected ? (
              <span className="lc-status-text">Connected as {address}</span>
            ) : (
              <span className="lc-status-text">Connect your wallet to play</span>
            )}
          </div>
        </div>
        <div className="lc-hero__card">
          <p className="lc-hero__label">Reward table</p>
          <div className="lc-hero__grid">
            <div>
              <p className="lc-hero__value">1 match</p>
              <p className="lc-hero__meta">+100 pts</p>
            </div>
            <div>
              <p className="lc-hero__value">2-3 matches</p>
              <p className="lc-hero__meta">+1,000 pts</p>
            </div>
            <div>
              <p className="lc-hero__value">4 matches</p>
              <p className="lc-hero__meta">+1,000,000 pts</p>
            </div>
          </div>
          <p className="lc-hero__foot">
            Tickets cost 0.001 ETH · encrypted from end to end
            {needsDeployment ? ' · replace the placeholder address after deploying to Sepolia' : ''}
          </p>
        </div>
      </section>

      <section className="lc-grid">
        <TicketForm />
        <DrawPanel />
      </section>

      <ScorePanel />
    </div>
  );
}
