import React from "react";
import { Text, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { useAuth } from "@/providers/auth-provider";
import { FONT, RADII } from "@/constants/theme";
import { formatCompactCurrency } from "@/lib/format";

export interface DonutSlice {
  name: string;
  color: string;
  value: number;
}

/**
 * Native SVG donut ring chart for Spending by Category (zero extra libraries).
 */
export function CategoryDonutChart({
  data,
  currency,
}: {
  data: DonutSlice[];
  currency: string;
}) {
  const { colors } = useAuth();
  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (data.length === 0 || total <= 0) {
    return (
      <Text
        style={{
          fontFamily: FONT.regular,
          fontSize: 13,
          color: colors.mutedForeground,
          textAlign: "center",
          paddingVertical: 18,
        }}
      >
        No expenses recorded in this period yet.
      </Text>
    );
  }

  const size = 148;
  const stroke = 19;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = data.length > 1 ? 3 : 0;

  let cumulative = 0;
  const segments = data.map((slice) => {
    const rawLen = (slice.value / total) * circumference;
    const len = Math.max(2, rawLen - gap);
    const offset = -cumulative;
    cumulative += rawLen;
    return { ...slice, len, offset, pct: (slice.value / total) * 100 };
  });

  return (
    <View style={{ gap: 16 }}>
      <View style={{ alignItems: "center", justifyContent: "center" }}>
        <View
          style={{
            width: size,
            height: size,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg width={size} height={size}>
            <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={colors.muted}
                strokeWidth={stroke}
              />
              {segments.map((seg) => (
                <Circle
                  key={seg.name}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${seg.len} ${circumference}`}
                  strokeDashoffset={seg.offset}
                  strokeLinecap="butt"
                />
              ))}
            </G>
          </Svg>
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 10,
                letterSpacing: 0.7,
                textTransform: "uppercase",
                color: colors.subtleText,
              }}
            >
              Spent
            </Text>
            <Text
              style={{
                fontFamily: FONT.extrabold,
                fontSize: 16,
                letterSpacing: -0.4,
                color: colors.foreground,
                fontVariant: ["tabular-nums"],
                marginTop: 1,
              }}
            >
              {formatCompactCurrency(total, currency)}
            </Text>
          </View>
        </View>
      </View>

      <View style={{ gap: 9 }}>
        {segments.map((seg) => (
          <View
            key={seg.name}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                flex: 1,
              }}
            >
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 4.5,
                  backgroundColor: seg.color,
                }}
              />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 13,
                  color: colors.foreground,
                  flexShrink: 1,
                }}
              >
                {seg.name}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 12.5,
                  color: colors.foreground,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatCompactCurrency(seg.value, currency)}
              </Text>
              <Text
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 11,
                  color: colors.subtleText,
                  width: 32,
                  textAlign: "right",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {seg.pct.toFixed(0)}%
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export interface CashflowBarPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
}

/**
 * Clean grouped bar chart with subtle horizontal gridlines and highlighted active month.
 */
export function CashflowBarChart({
  items,
  currency,
}: {
  items: CashflowBarPoint[];
  currency: string;
}) {
  const { colors } = useAuth();
  const maxVal = Math.max(1, ...items.flatMap((i) => [i.income, i.expense]));
  const chartHeight = 112;

  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          position: "relative",
          height: chartHeight + 24,
          justifyContent: "flex-end",
        }}
      >
        {/* Subtle horizontal reference gridlines */}
        {[0, 0.5, 1].map((step) => (
          <View
            key={step}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 24 + chartHeight * step,
              borderTopWidth: 1,
              borderTopColor: colors.chartGrid,
              flexDirection: "row",
              justifyContent: "flex-end",
            }}
          >
            {step > 0 ? (
              <Text
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 9.5,
                  color: colors.chartTick,
                  marginTop: -13,
                  backgroundColor: colors.card,
                  paddingLeft: 4,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatCompactCurrency(maxVal * step, currency)}
              </Text>
            ) : null}
          </View>
        ))}

        {/* Bars */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
            paddingRight: 2,
          }}
        >
          {items.map((item, idx) => {
            const isCurrent = idx === items.length - 1;
            const incH = Math.max(
              item.income > 0 ? 6 : 2,
              (item.income / maxVal) * chartHeight
            );
            const expH = Math.max(
              item.expense > 0 ? 6 : 2,
              (item.expense / maxVal) * chartHeight
            );
            return (
              <View
                key={item.key}
                style={{ flex: 1, alignItems: "center", gap: 8 }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 4,
                    height: chartHeight,
                  }}
                >
                  <View
                    style={{
                      width: 11,
                      height: incH,
                      borderRadius: RADII.xs,
                      borderBottomLeftRadius: 2,
                      borderBottomRightRadius: 2,
                      backgroundColor: colors.chartIncome,
                      opacity: isCurrent ? 1 : 0.72,
                    }}
                  />
                  <View
                    style={{
                      width: 11,
                      height: expH,
                      borderRadius: RADII.xs,
                      borderBottomLeftRadius: 2,
                      borderBottomRightRadius: 2,
                      backgroundColor: colors.chartExpense,
                      opacity: isCurrent ? 1 : 0.72,
                    }}
                  />
                </View>
                <Text
                  style={{
                    fontFamily: isCurrent ? FONT.bold : FONT.medium,
                    fontSize: 11,
                    color: isCurrent ? colors.foreground : colors.chartTick,
                  }}
                >
                  {item.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
