"use client";

import { BarChart } from "@mui/x-charts/BarChart";
import { PieChart } from "@mui/x-charts/PieChart";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs from "dayjs";
import type { Range } from "@/lib/admin/booking-stats";

// Palette = the admin's own tokens (copper, ink, mist) as hex, since MUI can't read CSS variables in SVG fills everywhere.
const COPPER = "#905b31";
const STATUS_COLOR = {
  new: "#905b31",
  contacted: "#3f7d99",
  forwarded: "#6f5a99",
  confirmed: "#2d7a55",
  cancelled: "#8a9ca4",
} as const;
const theme = createTheme({
  typography: { fontFamily: "inherit", fontSize: 13 },
  palette: { primary: { main: "#051e27" } },
  components: { MuiTextField: { defaultProps: { size: "small" } } },
});

type Props =
  | {
      view: "time";
      range: Range;
      series: { keys: string[]; counts: number[]; total: number };
      custom: { from: string; to: string } | null;
      onCustom: (v: { from: string; to: string }) => void;
      today: string;
    }
  | { view: "experience"; rows: { label: string; value: number }[] }
  | {
      view: "status";
      rows: {
        label: string;
        value: number;
        status: keyof typeof STATUS_COLOR;
      }[];
    };

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
function tick(key: string, grain: Range["grain"]) {
  if (grain === "hour") return `${key.slice(11, 13)}:00`;
  if (grain === "month")
    return `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;
  return `${key.slice(8, 10)} ${MONTHS[Number(key.slice(5, 7)) - 1]}`;
}

export default function ChartsMui(props: Props) {
  return (
    <ThemeProvider theme={theme}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        {props.view === "time" && <Time {...props} />}
        {props.view === "experience" && (
          <div className="adm-anim-x">
            <BarChart
              skipAnimation
              layout="horizontal"
              height={Math.max(200, props.rows.length * 56)}
              margin={{ left: 8, right: 16 }}
              yAxis={[
                {
                  scaleType: "band",
                  data: props.rows.map((r) => r.label),
                  width: 140,
                },
              ]}
              xAxis={[{ min: 0, tickMinStep: 1 }]}
              series={[
                {
                  data: props.rows.map((r) => r.value),
                  color: COPPER,
                  label: "Requests",
                },
              ]}
              hideLegend
              aria-label="Booking requests by experience"
            />
          </div>
        )}
        {props.view === "status" && (
          <div className="adm-anim-pie">
            <PieChart
              skipAnimation
              height={220}
              series={[
                {
                  data: props.rows.map((r) => ({
                    id: r.status,
                    label: r.label,
                    value: r.value,
                    color: STATUS_COLOR[r.status],
                  })),
                  innerRadius: 56,
                  paddingAngle: 2,
                  cornerRadius: 3,
                },
              ]}
              aria-label="Booking requests by status"
            />
          </div>
        )}
      </LocalizationProvider>
    </ThemeProvider>
  );
}

function Time({
  range,
  series,
  custom,
  onCustom,
  today,
}: Extract<Props, { view: "time" }>) {
  return (
    <div className="grid gap-4">
      {custom && (
        <div className="flex flex-wrap gap-3">
          <DatePicker
            label="From"
            value={dayjs(custom.from)}
            maxDate={dayjs(today)}
            onChange={(v) =>
              v?.isValid() &&
              onCustom({ ...custom, from: v.format("YYYY-MM-DD") })
            }
            slotProps={{ textField: { size: "small" } }}
          />
          <DatePicker
            label="To"
            value={dayjs(custom.to)}
            minDate={dayjs(custom.from)}
            maxDate={dayjs(today)}
            onChange={(v) =>
              v?.isValid() &&
              onCustom({ ...custom, to: v.format("YYYY-MM-DD") })
            }
            slotProps={{ textField: { size: "small" } }}
          />
        </div>
      )}
      <div
        className="adm-anim-y"
        key={`${range.from}|${range.to}|${range.grain}`}
      >
        <BarChart
          skipAnimation
          height={300}
          xAxis={[
            {
              scaleType: "band",
              data: series.keys,
              valueFormatter: (k: string) => tick(k, range.grain),
              tickLabelInterval: (_v: string, i: number) =>
                i % Math.ceil(series.keys.length / 12) === 0,
            },
          ]}
          yAxis={[{ min: 0, tickMinStep: 1 }]}
          series={[{ data: series.counts, color: COPPER, label: "Requests" }]}
          hideLegend
          aria-label="Booking requests received over time"
        />
      </div>
    </div>
  );
}
