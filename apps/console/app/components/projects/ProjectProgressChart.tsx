import { colors } from "@nodora/ui/tokens";
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { useTranslation } from "react-i18next";
import { formatPlainDate } from "../../core/datetime/format";
import type { ProgressSnapshot } from "../../core/projects/progress-api";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip);

// The same primary color ProjectsMap uses for an active project's pin
// (ADR-0014: Chart.js for the dashboard's progress charts) — one accent
// color for "this project, in progress" across both visualizations.
const LINE_COLOR = colors.light.primary;

export function ProjectProgressChart({ snapshots }: { snapshots: ProgressSnapshot[] }) {
  const { i18n } = useTranslation();

  const data = {
    labels: snapshots.map((s) => formatPlainDate(s.recordedOn, i18n.language)),
    datasets: [
      {
        data: snapshots.map((s) => s.percent),
        borderColor: LINE_COLOR,
        backgroundColor: `${LINE_COLOR}22`,
        fill: true,
        tension: 0.25,
        pointRadius: 3,
        pointBackgroundColor: LINE_COLOR,
      },
    ],
  };

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => `${ctx.parsed.y}%` } } },
    scales: {
      y: { min: 0, max: 100, ticks: { callback: (value) => `${value}%` }, grid: { color: "rgba(128,128,128,0.15)" } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div className="h-48">
      <Line data={data} options={options} />
    </div>
  );
}
