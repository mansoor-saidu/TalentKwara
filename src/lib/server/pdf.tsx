import React from "react";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { Profile } from "../schemas";
const styles = StyleSheet.create({
  page: { padding: 42, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.5, color: "#182d25" },
  name: { fontSize: 23, fontFamily: "Helvetica-Bold", marginBottom: 11, lineHeight: 1.3 },
  headline: { fontSize: 12, marginBottom: 10, lineHeight: 1.4 }, contact: { fontSize: 9, color: "#40554a", marginBottom: 16 },
  section: { marginTop: 15 }, heading: { fontSize: 11, fontFamily: "Helvetica-Bold", borderBottomWidth: 0.7, borderBottomColor: "#a5b5aa", paddingBottom: 4, marginBottom: 7 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 2 }, entry: { marginBottom: 10 }, bullet: { paddingLeft: 10, marginBottom: 3 },
  footer: { position: "absolute", bottom: 22, left: 42, right: 42, fontSize: 8, color: "#607369", textAlign: "right" },
});
export async function generatePDF(p: Profile) {
  const text = (value: string) => value.replace(/\u0000/g, "");
  return renderToBuffer(<Document title={`${p.name} — CV`} author={p.name}>
    <Page size="A4" style={styles.page}>
      <Text style={styles.name}>{text(p.name)}</Text>
      {p.headline && <Text style={styles.headline}>{text(p.headline)}</Text>}
      <Text style={styles.contact}>{[p.city, p.state, p.country].filter(Boolean).join(", ")}{p.email ? ` | ${p.email}` : ""}{p.phone ? ` | ${p.phone}` : ""}</Text>
      {p.summary && <View style={styles.section}><Text style={styles.heading}>Profile</Text><Text>{text(p.summary)}</Text></View>}
      {!!p.skills.length && <View style={styles.section}><Text style={styles.heading}>Skills</Text><Text>{p.skills.map(text).join(", ")}</Text></View>}
      {!!p.experience.length && <View style={styles.section}><Text style={styles.heading}>Experience</Text>{p.experience.map(e => <View key={e.id} style={styles.entry}><Text style={styles.title}>{text(e.title)}{e.organization ? ` — ${text(e.organization)}` : ""}</Text>{e.dates && <Text>{text(e.dates)}</Text>}{e.bullets.map((b, i) => <Text key={i} style={styles.bullet}>• {text(b)}</Text>)}</View>)}</View>}
      {p.projects && <View style={styles.section}><Text style={styles.heading}>Projects & practical work</Text><Text>{text(p.projects)}</Text></View>}
      {p.education && <View style={styles.section}><Text style={styles.heading}>Education & training</Text><Text>{text(p.education)}</Text></View>}
      {!["unknown", "not_applicable", "not_started"].includes(p.nysc) && <View style={styles.section}><Text style={styles.heading}>NYSC</Text><Text>{p.nysc === "completed" ? "Completed" : p.nysc === "serving" ? "Currently serving" : "Exempt"}</Text></View>}
      {p.isDemo && <View style={styles.section}><Text style={{ fontSize: 8, color: "#607369" }}>Sample candidate — demonstration only. Replace these details before applying.</Text></View>}
      <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => `${p.isDemo ? "Sample candidate — demonstration only | " : ""}${pageNumber} / ${totalPages}`} />
    </Page>
  </Document>);
}
