import { Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import qrcode from "qrcode-generator";
import { SITE_URL } from "./HomePage/homeContent";

const styles = StyleSheet.create({
  block: { position: "absolute", left: 0, top: 30, flexDirection: "row", alignItems: "center" },
  code: { width: 80, height: 80 },
  text: { marginLeft: 12, fontSize: 10, lineHeight: 1.3 },
});

// A printed code must always open the real website, even if the PDF was made from another address.
const checkUrl = (code: string) =>
  `${import.meta.env.DEV ? window.location.origin : SITE_URL}/check/${code}`;

export default function PdfQrCode({ code, name }: { code: string; name: "report" | "invoice" }) {
  const qr = qrcode(0, "M");
  qr.addData(checkUrl(code));
  qr.make();
  const size = qr.getModuleCount();
  let squares = "";
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (qr.isDark(row, column)) squares += `M${column} ${row}h1v1h-1z`;
    }
  }
  return (
    <View style={styles.block}>
      <Svg style={styles.code} viewBox={`0 0 ${size} ${size}`}>
        <Path d={squares} fill="#000" />
      </Svg>
      <View style={styles.text}>
        <Text>Scan to check that this</Text>
        <Text>{name} is from our lab</Text>
      </View>
    </View>
  );
}
