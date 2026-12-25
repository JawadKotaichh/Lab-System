import { Image, StyleSheet, Text, View } from "@react-pdf/renderer";
import { getSignatureImages } from "./signatureImages";

const styles = StyleSheet.create({
  block: { position: "relative", alignItems: "flex-end", height: 125 },
  stamp: { position: "absolute", top: 0, right: 0, width: 110, height: 110, objectFit: "contain" },
  signature: { position: "absolute", top: 20, right: 5, width: 100, height: 70, objectFit: "contain" },
  label: { position: "absolute", top: 110, right: 0, width: 110, fontSize: 12, textAlign: "center" },
});

// The page around the PDF must load the images first, with WithSignatureImages.
export default function PdfSignature({ show }: { show?: boolean }) {
  const images = show ? getSignatureImages() : null;
  return <View style={styles.block} wrap={false}>
    {images && <>
      <Image src={images.stamp} style={styles.stamp} />
      <Image src={images.signature} style={styles.signature} />
    </>}
    <Text style={styles.label}>Signature</Text>
  </View>;
}
