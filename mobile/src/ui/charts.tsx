/**
 * Charts, drawn with react-native-svg. Touch or drag to read a value; "View as table" shows them all.
 * Series colours are the portal's and always go in this order (checked for colour-blind readers on white).
 */
import React, { useState } from 'react';
import { type GestureResponderEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { Txt } from './Txt';
import { Card, Empty, styles as basics } from './basics';
import { colors, fonts } from './theme';

const SERIES = ['#6b45a8', '#b07d00', '#0e8f84'];
const GRID = '#ecebe5';
const HEIGHT = 190;
const PAD = { left: 40, right: 12, top: 12, bottom: 26 };

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
const short = (n: number, max: number) =>
  max >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : max >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : `${+n.toFixed(1)}`;

function Frame({
  title,
  readout,
  legend,
  table,
  empty,
  children,
}: {
  title: string;
  readout: React.ReactNode;
  legend?: string[];
  table: { head: string[]; rows: string[][] };
  empty?: boolean;
  children: (width: number) => React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  const [asTable, setAsTable] = useState(false);
  return (
    <Card>
      <View style={[basics.row, styles.head]}>
        <Txt kind="heading" style={basics.grow}>
          {title}
        </Txt>
        {empty ? null : (
          <Pressable onPress={() => setAsTable(!asTable)} hitSlop={10} accessibilityRole="button">
            <Txt kind="label" color={colors.brand700}>
              {asTable ? 'View as chart' : 'View as table'}
            </Txt>
          </Pressable>
        )}
      </View>
      {empty ? (
        <Empty text="No figures yet." icon="chart" />
      ) : asTable ? (
        <View>
          {[table.head, ...table.rows].map((r, i) => (
            <View key={i} style={[styles.tableRow, i > 0 && basics.divider]}>
              {r.map((c, j) => (
                <Txt
                  key={j}
                  kind={i === 0 ? 'tiny' : 'small'}
                  style={basics.grow}
                  color={i === 0 ? colors.muted : colors.text}
                  align={j ? 'right' : 'left'}
                >
                  {c}
                </Txt>
              ))}
            </View>
          ))}
        </View>
      ) : (
        <>
          {legend ? (
            <View style={styles.legend}>
              {legend.map((name, i) => (
                <View key={name} style={[basics.row, styles.legendItem]}>
                  <View style={[styles.swatch, { backgroundColor: SERIES[i] }]} />
                  <Txt kind="small">{name}</Txt>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.readout} accessibilityLiveRegion="polite">
            {readout}
          </View>
          <View
            onLayout={e => setWidth(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`${title}. Use View as table for the values.`}
          >
            {width ? children(width) : null}
          </View>
        </>
      )}
    </Card>
  );
}

function Grid({
  width,
  max,
  y,
  suffix = '',
}: {
  width: number;
  max: number;
  y: (v: number) => number;
  suffix?: string;
}) {
  return (
    <>
      {[0, 0.25, 0.5, 0.75, 1].map(f => (
        <React.Fragment key={f}>
          <Line x1={PAD.left} x2={width - PAD.right} y1={y(max * f)} y2={y(max * f)} stroke={GRID} strokeWidth={1} />
          <SvgText
            x={PAD.left - 6}
            y={y(max * f) + 4}
            textAnchor="end"
            fontSize={10.5}
            fontFamily={fonts.regular}
            fill={colors.muted}
          >
            {short(max * f, max) + suffix}
          </SvgText>
        </React.Fragment>
      ))}
    </>
  );
}

/** Follows the finger over the plot and reports the nearest position. */
function touch(count: number, at: (x: number) => number, pick: (i: number) => void) {
  const read = (e: GestureResponderEvent) => pick(Math.max(0, Math.min(count - 1, at(e.nativeEvent.locationX))));
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => true,
    onResponderGrant: read,
    onResponderMove: read,
  };
}

/** One value over time, e.g. attendance % per day. Days without a value leave a gap. */
export function LineChart({
  title,
  points,
  suffix = '',
  max: fixed,
}: {
  title: string;
  points: { label: string; value: number | null }[];
  suffix?: string;
  max?: number;
}) {
  const values = points.flatMap(p => (p.value === null ? [] : [p.value]));
  const last = points.reduce((found, p, i) => (p.value === null ? found : i), -1);
  const [picked, pick] = useState<number | null>(null);
  const at = picked ?? last;
  const max = fixed ?? niceMax(Math.max(1, ...values));
  const y = (v: number) => PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - v / max);
  const point = points[at];
  const text = (v: number | null) => (v === null ? 'no data' : `${v}${suffix}`);
  return (
    <Frame
      title={title}
      empty={!values.length}
      readout={
        point ? (
          <Txt kind="small">
            <Txt kind="strong">{text(point.value)}</Txt>
            {`  ${point.label}`}
          </Txt>
        ) : null
      }
      table={{ head: ['Day', 'Value'], rows: points.map(p => [p.label, p.value === null ? '—' : text(p.value)]) }}
    >
      {width => {
        const step = points.length > 1 ? (width - PAD.left - PAD.right - 12) / (points.length - 1) : 0;
        const x = (i: number) => PAD.left + 6 + i * step;
        const d = points
          .map((p, i) =>
            p.value === null ? '' : `${i && points[i - 1].value !== null ? 'L' : 'M'}${x(i)},${y(p.value)}`,
          )
          .join('');
        return (
          <View {...touch(points.length, px => Math.round((px - PAD.left - 6) / (step || 1)), pick)}>
            <Svg width={width} height={HEIGHT} pointerEvents="none">
              <Grid width={width} max={max} y={y} suffix={suffix} />
              {picked === null ? null : (
                <Line
                  x1={x(at)}
                  x2={x(at)}
                  y1={PAD.top}
                  y2={HEIGHT - PAD.bottom}
                  stroke={colors.placeholder}
                  strokeWidth={1}
                />
              )}
              <Path d={d} fill="none" stroke={SERIES[0]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {points.map((p, i) =>
                p.value === null ? null : (
                  <Circle
                    key={i}
                    cx={x(i)}
                    cy={y(p.value)}
                    r={i === at ? 6 : 4}
                    fill={SERIES[0]}
                    stroke={colors.surface}
                    strokeWidth={2}
                  />
                ),
              )}
              {points.map((p, i) => (
                <SvgText
                  key={`t${i}`}
                  x={x(i)}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontFamily={fonts.regular}
                  fill={colors.muted}
                >
                  {p.label.slice(0, 6)}
                </SvgText>
              ))}
            </Svg>
          </View>
        );
      }}
    </Frame>
  );
}

/** Up to three series side by side per month. */
export function ColumnsChart({
  title,
  categories,
  series,
  format,
}: {
  title: string;
  categories: string[];
  series: { name: string; values: number[] }[];
  format: (n: number) => string;
}) {
  const [picked, pick] = useState<number | null>(null);
  const at = picked ?? categories.length - 1;
  const top = Math.max(0, ...series.flatMap(s => s.values));
  const max = niceMax(top);
  const y = (v: number) => PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - v / max);
  return (
    <Frame
      title={title}
      empty={!top}
      legend={series.map(s => s.name)}
      readout={
        <View style={styles.readoutRow}>
          <Txt kind="label">{categories[at]}</Txt>
          {series.map((s, i) => (
            <View key={s.name} style={[basics.row, styles.legendItem]}>
              <View style={[styles.lineKey, { backgroundColor: SERIES[i] }]} />
              <Txt kind="label" color={colors.text}>
                {format(s.values[at] || 0)}
              </Txt>
            </View>
          ))}
        </View>
      }
      table={{
        head: ['Month', ...series.map(s => s.name)],
        rows: categories.map((c, i) => [c, ...series.map(s => format(s.values[i] || 0))]),
      }}
    >
      {width => {
        const band = (width - PAD.left - PAD.right) / Math.max(1, categories.length);
        const gap = 2;
        const bar = Math.min(24, (band * 0.72 - gap * (series.length - 1)) / series.length);
        const group = series.length * bar + (series.length - 1) * gap;
        return (
          <View {...touch(categories.length, px => Math.floor((px - PAD.left) / band), pick)}>
            <Svg width={width} height={HEIGHT} pointerEvents="none">
              <Grid width={width} max={max} y={y} />
              {categories.map((c, ci) => {
                const x0 = PAD.left + ci * band + (band - group) / 2;
                return (
                  <React.Fragment key={ci}>
                    {series.map((s, si) => {
                      const v = s.values[ci] || 0;
                      if (v <= 0) return null;
                      const x = x0 + si * (bar + gap);
                      const base = y(0);
                      const head = Math.min(y(v), base - 1);
                      const r = Math.min(4, base - head, bar / 2);
                      const d = `M${x},${base}V${head + r}Q${x},${head} ${x + r},${head}H${x + bar - r}Q${
                        x + bar
                      },${head} ${x + bar},${head + r}V${base}Z`;
                      return (
                        <Path key={si} d={d} fill={SERIES[si]} opacity={picked === null || ci === at ? 1 : 0.45} />
                      );
                    })}
                    <SvgText
                      x={PAD.left + ci * band + band / 2}
                      y={HEIGHT - 8}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontFamily={fonts.regular}
                      fill={colors.muted}
                    >
                      {c}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </Svg>
          </View>
        );
      }}
    </Frame>
  );
}

/** Shares of a total as bars, largest first, each with its amount. */
export function BarList({
  title,
  rows,
  format,
}: {
  title: string;
  rows: { label: string; value: number }[];
  format: (n: number) => string;
}) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map(r => r.value));
  return (
    <Card>
      <Txt kind="heading">{title}</Txt>
      {sorted.length ? (
        sorted.map(r => (
          <View key={r.label} style={styles.barRow}>
            <View style={basics.row}>
              <Txt kind="small" color={colors.text2} style={basics.grow}>
                {r.label}
              </Txt>
              <Txt kind="label" color={colors.text}>
                {format(r.value)}
              </Txt>
            </View>
            <View style={[styles.bar, { width: `${Math.max(1, (r.value / max) * 100)}%` }]} />
          </View>
        ))
      ) : (
        <Txt color={colors.muted}>No figures for these dates.</Txt>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { gap: 8 },
  tableRow: { flexDirection: 'row', gap: 8, paddingVertical: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  legendItem: { gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  lineKey: { width: 12, height: 3, borderRadius: 2 },
  readout: { minHeight: 22 },
  readoutRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2, alignItems: 'center' },
  barRow: { gap: 5, paddingVertical: 5 },
  bar: { height: 8, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: SERIES[0] },
});
