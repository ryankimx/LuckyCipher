import { ConnectButton } from '@rainbow-me/rainbowkit';
import '../styles/Header.css';

export function Header() {
  return (
    <header className="lc-header">
      <div className="lc-header__brand">
        <div className="lc-logo">LuckyCipher</div>
        <p className="lc-tagline">Encrypted four-number draw secured by Zama FHE</p>
      </div>
      <ConnectButton />
    </header>
  );
}
