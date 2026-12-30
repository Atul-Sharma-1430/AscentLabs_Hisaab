import { ArrowRight, FolderOpen, PlusCircle } from "lucide-react";

export function LandingPage({ planCount, onNewPlan, onViewPlans }) {
  return (
    <section className="landing-wrap">
      <h1 className="landing-title">
        Plan, track, and settle group expenses effortlessly.
      </h1>

      <p className="landing-subtitle">
        Set individual starting balances, log shared expenses by category, pick
        exact contributors, and settle up in the fewest possible transfers.
      </p>

      <div className="landing-options">
        <button
          type="button"
          className="landing-card primary"
          onClick={onNewPlan}
        >
          <div className="landing-icon">
            <PlusCircle size={24} />
          </div>
          <h2 className="landing-card-title">Plan a New Hisaab</h2>
          <p className="landing-card-desc">
            Start a fresh trip or expense plan. Add participants, set each
            person’s initial balance, and track every expense cleanly.
          </p>
          <span className="landing-card-cta">
            Create plan <ArrowRight size={15} />
          </span>
        </button>

        <button type="button" className="landing-card" onClick={onViewPlans}>
          <div className="landing-icon">
            <FolderOpen size={24} />
          </div>
          <h2 className="landing-card-title">
            View Previous Plans
            {planCount > 0 && (
              <span className="count-pill tabular">{planCount}</span>
            )}
          </h2>
          <p className="landing-card-desc">
            {planCount > 0
              ? `Open any of your ${planCount} saved ${planCount === 1 ? "plan" : "plans"} to review category breakdowns, balances, and settlements.`
              : "Access all previously created plans, review expenses by category, and manage settlements anytime."}
          </p>
          <span className="landing-card-cta">
            Browse plans <ArrowRight size={15} />
          </span>
        </button>
      </div>
    </section>
  );
}
