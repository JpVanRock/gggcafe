import "server-only";
import path from "node:path";
import { Document, Image, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { DIR, MUTED, NAVY, NEON, PINK, LINE, SOFT, registerFonts } from "@/lib/pdf/practice-plan-pdf";

// Her Mental Game Plan Card (user, 2026-12-15): a 4 × 6 in card, front and back, on white paper so it prints cleanly.
// Front: her name, team, position and number; her focus words; the Team Reset Words (Dugout → Culture); her four
// routines. Back: Lesson 9's T-chart (Poison and Superpower words) and her confidence statements. Anything she hasn't
// written yet prints as lines to fill in by hand. Long answers are cut to fit the card.

const W = 288; // 4 in
const H = 432; // 6 in
const RED = "#A61D1D"; // the site's danger color by day, for Poison

export type MentalCard = {
  name: string;
  number: string | null;
  team: string | null;
  position: string | null;
  focusWords: string | null;
  resetWords: string[];
  routines: { label: string; text: string | null }[];
  poison: string | null;
  superpower: string | null;
  confidence: string | null;
  lockIn: string;
};

const s = StyleSheet.create({
  page: { width: W, height: H, padding: 14, fontFamily: "DM Sans", fontSize: 7.5, color: NAVY, backgroundColor: "#FFFFFF" },
  // a hairline around the card, to cut along
  frame: { position: "absolute", top: 4, left: 4, right: 4, bottom: 4, borderWidth: 0.5, borderColor: LINE, borderRadius: 10 },
  band: { backgroundColor: NAVY, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center" },
  logo: { width: 26, height: 26, borderRadius: 5 },
  who: { flexGrow: 1, flexShrink: 1, marginLeft: 9 },
  kicker: { fontFamily: "Jost", fontWeight: 700, fontSize: 6.5, color: NEON, letterSpacing: 1.6, textTransform: "uppercase" },
  name: { fontFamily: "Jost", fontWeight: 700, fontSize: 17, color: "#FFFFFF", textTransform: "uppercase", letterSpacing: 0.6, marginTop: 1 },
  team: { fontFamily: "Jost", fontWeight: 500, fontSize: 7, color: "#C9D0E4", letterSpacing: 0.6, textTransform: "uppercase", marginTop: 2 },
  number: { fontFamily: "Jost", fontWeight: 700, fontSize: 34, color: PINK, marginLeft: 6, lineHeight: 1 },
  label: { fontFamily: "Jost", fontWeight: 700, fontSize: 6.5, color: MUTED, letterSpacing: 1.4, textTransform: "uppercase", marginBottom: 3 },
  focus: { fontFamily: "Jost", fontWeight: 700, fontSize: 15, lineHeight: 1.15, textTransform: "uppercase", letterSpacing: 0.4 },
  block: { marginTop: 11 },
  chips: { flexDirection: "row" },
  chip: { flexGrow: 1, flexBasis: 0, backgroundColor: PINK, borderRadius: 5, paddingVertical: 6, alignItems: "center" },
  chipText: { fontFamily: "Jost", fontWeight: 700, fontSize: 10.5, color: NAVY, textTransform: "uppercase", letterSpacing: 0.8 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 11, marginHorizontal: -4 },
  cell: { width: "50%", paddingHorizontal: 4, marginBottom: 8 },
  cellBox: { backgroundColor: SOFT, borderRadius: 6, padding: 7, height: 104 },
  body: { fontSize: 7.5, lineHeight: 1.35 },
  rule: { borderBottomWidth: 0.5, borderBottomColor: LINE, height: 11 },
  foot: { position: "absolute", left: 14, right: 14, bottom: 11, flexDirection: "row", justifyContent: "space-between", fontSize: 6, color: MUTED },
  // back
  tchart: { flexDirection: "row", marginTop: 10 },
  tside: { flexGrow: 1, flexBasis: 0 },
  thead: { borderBottomWidth: 2, borderBottomColor: NAVY, paddingBottom: 4 },
  tlabel: { fontFamily: "Jost", fontWeight: 700, fontSize: 15, textTransform: "uppercase", letterSpacing: 0.6 },
  tbody: { paddingTop: 8, paddingHorizontal: 6, height: 196 },
  twords: { fontSize: 10.5, lineHeight: 1.4 },
  tnote: { fontSize: 6.5, color: MUTED, marginTop: 4, paddingHorizontal: 6 },
  lockIn: { marginTop: 14, backgroundColor: NAVY, borderRadius: 8, padding: 10 },
  lockText: { fontFamily: "Jost", fontWeight: 700, fontSize: 10.5, color: NEON, textTransform: "uppercase", letterSpacing: 0.5, lineHeight: 1.2 },
});

/** Three thin slanted stripes, the site's speed stripes. */
function Stripes() {
  return (
    <Svg width={26} height={8} viewBox="0 0 26 8">
      <Path d="M4 8 L8 0 L10 0 L6 8 Z M11 8 L15 0 L17 0 L13 8 Z M18 8 L22 0 L24 0 L20 8 Z" fill={PINK} />
    </Svg>
  );
}

/** Her words, cut to fit; or lines to write on. */
function Words({ text, lines, maxLines, big = false }: { text: string | null; lines: number; maxLines: number; big?: boolean }) {
  if (text?.trim()) {
    return (
      <Text style={[big ? s.twords : s.body, { maxLines, textOverflow: "ellipsis" }]}>
        {text.trim()}
      </Text>
    );
  }
  return (
    <View>
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={s.rule} />
      ))}
    </View>
  );
}

function Foot({ side }: { side: string }) {
  return (
    <View style={s.foot} fixed>
      <Text>GGG.Cafe · Mental Game Plan Card</Text>
      <Text>{side}</Text>
    </View>
  );
}

function CardDocument({ card }: { card: MentalCard }) {
  const team = [card.team, card.position].filter(Boolean).join(" · ");
  return (
    <Document title={`Mental Game Plan Card · ${card.name}`} author="GGG.Cafe">
      {/* the front */}
      <Page size={[W, H]} style={s.page}>
        <View style={s.frame} fixed />
        <View style={s.band}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
          <Image src={path.join(DIR, "ggg-logo.png")} style={s.logo} />
          <View style={s.who}>
            <Text style={s.kicker}>Mental Game Plan</Text>
            <Text style={[s.name, { maxLines: 1, textOverflow: "ellipsis" }]}>
              {card.name}
            </Text>
            {team ? <Text style={s.team}>{team}</Text> : null}
          </View>
          {card.number ? <Text style={s.number}>{card.number}</Text> : null}
        </View>

        <View style={s.block}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 3 }}>
            <Stripes />
            <Text style={[s.label, { marginBottom: 0, marginLeft: 5 }]}>Focus words</Text>
          </View>
          {card.focusWords?.trim() ? (
            <Text style={[s.focus, { maxLines: 2, textOverflow: "ellipsis" }]}>
              {card.focusWords.trim()}
            </Text>
          ) : (
            <Words text={null} lines={2} maxLines={2} />
          )}
        </View>

        <View style={s.block}>
          <Text style={s.label}>Team reset words</Text>
          {card.resetWords.length ? (
            <View style={s.chips}>
              {card.resetWords.map((w, i) => (
                <View key={w} style={[s.chip, i > 0 ? { marginLeft: 6 } : {}]}>
                  <Text style={s.chipText}>{w}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Words text={null} lines={1} maxLines={1} />
          )}
        </View>

        <View style={s.grid}>
          {card.routines.map((r) => (
            <View key={r.label} style={s.cell}>
              <View style={s.cellBox}>
                <Text style={s.label}>{r.label}</Text>
                <Words text={r.text} lines={7} maxLines={8} />
              </View>
            </View>
          ))}
        </View>
        <Foot side="Front" />
      </Page>

      {/* the back */}
      <Page size={[W, H]} style={s.page}>
        <View style={s.frame} fixed />
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Stripes />
          <Text style={[s.kicker, { color: MUTED, marginLeft: 5 }]}>Confidence · {card.name}</Text>
        </View>

        <View style={s.tchart}>
          <View style={[s.tside, { borderRightWidth: 2, borderRightColor: NAVY }]}>
            <View style={s.thead}>
              <Text style={[s.tlabel, { color: RED, paddingHorizontal: 6 }]}>Poison</Text>
            </View>
            <View style={s.tbody}>
              <Words text={card.poison} lines={14} maxLines={12} big />
            </View>
          </View>
          <View style={s.tside}>
            <View style={s.thead}>
              <Text style={[s.tlabel, { color: PINK, paddingHorizontal: 6 }]}>Superpower</Text>
            </View>
            <View style={s.tbody}>
              <Words text={card.superpower} lines={14} maxLines={12} big />
            </View>
          </View>
        </View>
        <View style={{ flexDirection: "row" }}>
          <Text style={[s.tnote, { flexGrow: 1, flexBasis: 0 }]}>What I say when I&apos;m frustrated. Avoid it.</Text>
          <Text style={[s.tnote, { flexGrow: 1, flexBasis: 0 }]}>What I&apos;d tell my best friend. Use it.</Text>
        </View>

        <View style={[s.block, { marginTop: 12 }]}>
          <Text style={s.label}>Confidence statements</Text>
          <Words text={card.confidence} lines={3} maxLines={4} />
        </View>

        <View style={s.lockIn}>
          <Text style={s.lockText}>{card.lockIn}</Text>
        </View>
        <Foot side="Back" />
      </Page>
    </Document>
  );
}

export async function renderMentalCardPdf(card: MentalCard) {
  registerFonts();
  return renderToBuffer(<CardDocument card={card} />);
}

/** "mental-game-plan-card-maya-torres.pdf" */
export function mentalCardFilename(name: string) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `mental-game-plan-card${slug ? `-${slug}` : ""}.pdf`;
}
