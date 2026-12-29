interface RankingExplainerProps {
  className?: string;
}

export function RankingExplainer({ className = "" }: RankingExplainerProps) {
  return (
    <div className={className}>
      <ol className="space-y-1 text-xs leading-5 text-slate-600">
        <li>1. Fewest Severe miles</li>
        <li>2. Fewest High-risk miles</li>
        <li>3. Lowest distance-weighted average risk</li>
        <li>4. Shortest travel time</li>
      </ol>
      <p className="mt-2 text-xs leading-5 text-slate-600">
        Risk scores run from 0 to 4: Low 0 · Moderate 1 · High 2 · Severe 3 · No
        Travel 4. Lower is better. No Travel miles also contribute to average risk.
      </p>
    </div>
  );
}
