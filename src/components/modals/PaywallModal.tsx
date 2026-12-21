import React from 'react';
import { X, Check } from 'lucide-react';
import { useModal } from '../../context/ModalContext';
import { useAuth } from '../../context/AuthContext';
import { buildCheckoutUrl, POLAR_CHECKOUT_LINKS } from '../../types/subscription';
import { track } from '../../lib/analytics';
import { usePaywallTracking } from '../../lib/usePaywallTracking';

const PaywallModal: React.FC = () => {
  const { onClose, data } = useModal();
  const { user } = useAuth();
  usePaywallTracking('paywall', data?.reason);

  const openCheckout = (url: string) => {
    track('plan_clicked', { plan: url === POLAR_CHECKOUT_LINKS.monthly ? 'monthly' : 'lifetime' });
    window.open(buildCheckoutUrl(url, user), '_blank');
    onClose();
  };

  return (
    <div className="organizer-w-[500px] organizer-text-text-primary organizer-relative organizer-bg-bg-popover organizer-rounded-xl organizer-border organizer-border-border-subtle organizer-shadow-popover">
      <div className="organizer-flex organizer-justify-between organizer-items-center organizer-p-4 organizer-pb-2">
        <h2 className="organizer-text-lg organizer-font-bold">Purchase Gemfolders</h2>
        <button
          onClick={onClose}
          className="organizer-p-1 hover:organizer-bg-bg-surface-hover organizer-rounded-full organizer-transition-colors"
        >
          <X size={20} className="organizer-text-text-secondary" />
        </button>
      </div>

      <div className="organizer-text-center organizer-mb-6">
        <div className="organizer-text-sm organizer-text-text-secondary organizer-mb-1">Unlock full potential</div>
        <h1 className="organizer-text-2xl organizer-font-bold">
          Become a <span className="organizer-text-transparent organizer-bg-clip-text organizer-bg-gradient-to-r organizer-from-[var(--color-primary)] organizer-to-blue-400">Superuser</span>
        </h1>
      </div>

      <div className="organizer-px-6 organizer-space-y-3">
        <div
          onClick={() => openCheckout(POLAR_CHECKOUT_LINKS.lifetime)}
          className="organizer-bg-bg-surface hover:organizer-bg-bg-surface-hover organizer-border organizer-border-border-default organizer-rounded-xl organizer-p-4 organizer-flex organizer-flex-col organizer-items-center organizer-justify-center organizer-cursor-pointer organizer-transition-colors"
        >
          <div className="organizer-text-xs organizer-font-bold organizer-text-text-secondary organizer-uppercase organizer-tracking-wider organizer-mb-1">Lifetime</div>
          <div className="organizer-text-2xl organizer-font-bold">$29.99</div>
          <div className="organizer-text-xs organizer-text-text-secondary">One-time payment · No subscription</div>
        </div>

        <div
          onClick={() => openCheckout(POLAR_CHECKOUT_LINKS.monthly)}
          className="organizer-bg-bg-surface hover:organizer-bg-bg-surface-hover organizer-border organizer-border-border-default organizer-rounded-xl organizer-p-4 organizer-flex organizer-flex-col organizer-items-center organizer-justify-center organizer-cursor-pointer organizer-transition-colors"
        >
          <div className="organizer-text-xs organizer-font-bold organizer-text-text-secondary organizer-uppercase organizer-tracking-wider organizer-mb-1">Monthly</div>
          <div className="organizer-flex organizer-items-baseline organizer-gap-1">
            <span className="organizer-text-2xl organizer-font-bold">$3.99</span>
            <span className="organizer-text-sm organizer-text-text-secondary">/month</span>
          </div>
        </div>

        <p className="organizer-text-xs organizer-text-text-tertiary organizer-text-center organizer-mt-3">
          Prices exclude taxes. Final amount may vary.
        </p>
      </div>

      <div className="organizer-p-6 organizer-pb-8">
        <div className="organizer-flex organizer-items-start organizer-gap-2 organizer-mb-4">
          <div className="organizer-mt-1">
            <div className="organizer-bg-[var(--color-primary)]/20 organizer-p-1 organizer-rounded-full">
              <Check size={14} className="organizer-text-[var(--color-primary)]" />
            </div>
          </div>
          <div>
            <div className="organizer-font-bold organizer-text-[var(--color-primary)] organizer-text-sm organizer-mb-1">Get full access to all features:</div>
            <div className="organizer-text-xs organizer-text-text-secondary organizer-leading-relaxed">
              Unlimited Folders for Chats • Bookmarks • Plus more...
            </div>

          </div>
        </div>

        <div className="organizer-flex organizer-items-start organizer-gap-2">
          <div className="organizer-mt-1">
            <div className="organizer-bg-[var(--color-primary)]/20 organizer-p-1 organizer-rounded-full">
              <Check size={14} className="organizer-text-[var(--color-primary)]" />
            </div>
          </div>
          <div>
            <div className="organizer-font-bold organizer-text-[var(--color-primary)] organizer-text-sm organizer-mb-1">Support an Indie Developer</div>
            <div className="organizer-text-xs organizer-text-text-secondary organizer-leading-relaxed">
              Your support helps me dedicate more time to <span className="organizer-font-bold organizer-text-text-primary">building new features, fixing bugs, and making the extension better for everyone.</span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default PaywallModal;
