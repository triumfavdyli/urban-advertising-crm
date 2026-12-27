import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import t from '../i18n'

const BAR_COLOR = 'var(--color-chart)'
const TEXT_COLOR = 'var(--color-slate-600)'
const TOOLTIP_STYLE = {
  background: 'var(--color-surface)',
  borderColor: 'var(--color-slate-300)',
  borderRadius: 6,
}

export default function StatusChart({ rows, labels, title }) {
  if (rows.every((row) => row.count === 0)) {
    return <p className="text-sm text-slate-600">{t.noData}</p>
  }
  const data = rows.map(({ status, count }) => ({ label: labels[status], count }))

  return (
    <>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={data.length * 36}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 32, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="label"
              width={104}
              axisLine={false}
              tickLine={false}
              tick={{ fill: TEXT_COLOR, fontSize: 13 }}
            />
            <Tooltip
              shared={false}
              cursor={false}
              formatter={(count, _name, { payload }) => [count, payload.label]}
              labelStyle={{ display: 'none' }}
              contentStyle={TOOLTIP_STYLE}
              itemStyle={{ color: 'inherit' }}
              isAnimationActive={false}
            />
            <Bar
              dataKey="count"
              name={t.count}
              fill={BAR_COLOR}
              barSize={18}
              radius={[0, 4, 4, 0]}
              activeBar={{ fillOpacity: 0.8 }}
              isAnimationActive={false}
            >
              <LabelList dataKey="count" position="right" fill={TEXT_COLOR} fontSize={13} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map(({ label, count }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
