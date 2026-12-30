import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { addSignature, readSignatures, type Signature } from './storage';
import type { Theme } from './theme';

type Point = { x: number; y: number };
type Props = { visible: boolean; theme: Theme; onPick: (signature: Signature) => void; onClose: () => void };

const toPath = (stroke: Point[]) => 'M' + stroke.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L') + ' l0.1 0';

export function SignatureSheet({ visible, theme, onPick, onClose }: Props) {
  const [saved, setSaved] = useState<Signature[]>([]);
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [crop, setCrop] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const exporter = useRef<Svg>(null);

  useEffect(() => {
    if (!visible) return;
    setStrokes([]);
    setCrop(null);
    readSignatures().then(setSaved);
  }, [visible]);

  const pick = async (signature: Signature, save: boolean) => {
    if (save) await addSignature(signature);
    onPick(signature);
  };

  const draw = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => setStrokes((all) => [...all, [{ x: e.x, y: e.y }]]))
    .onUpdate((e) => setStrokes((all) => [...all.slice(0, -1), [...(all.at(-1) ?? []), { x: e.x, y: e.y }]]));

  // Once the cropped copy is on screen, turn it into a transparent PNG.
  useEffect(() => {
    if (!crop) return;
    const timer = setTimeout(() => {
      exporter.current?.toDataURL((base64) => {
        pick({ base64: base64.replace(/\s/g, ''), mime: 'image/png', aspect: crop.width / crop.height }, true);
      });
    }, 100);
    return () => clearTimeout(timer);
  }, [crop]);

  const finish = () => {
    const points = strokes.flat();
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const x = Math.min(...xs) - 4;
    const y = Math.min(...ys) - 4;
    setCrop({ x, y, width: Math.max(...xs) + 4 - x, height: Math.max(...ys) + 4 - y });
  };

  const importPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.9 });
    const asset = result.assets?.[0];
    if (!asset?.base64) return;
    const mime = asset.base64.startsWith('iVBOR') ? 'image/png' : 'image/jpeg';
    await pick({ base64: asset.base64, mime, aspect: asset.width / asset.height }, true);
  };

  const strokeProps = { stroke: '#111', strokeWidth: 3, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: theme.card }]}>
          {saved.length > 0 && (
            <View style={styles.row}>
              {saved.map((signature, index) => (
                <Pressable key={index} style={styles.thumb} onPress={() => pick(signature, false)}>
                  <Image source={{ uri: `data:${signature.mime};base64,${signature.base64}` }} style={styles.thumbImage} />
                </Pressable>
              ))}
            </View>
          )}
          <GestureDetector gesture={draw}>
            <View style={styles.pad}>
              <Svg width="100%" height="100%">
                {strokes.map((stroke, index) => (
                  <Path key={index} d={toPath(stroke)} {...strokeProps} />
                ))}
              </Svg>
            </View>
          </GestureDetector>
          <View style={[styles.row, styles.actions]}>
            <Pressable onPress={importPhoto}><Text style={[styles.action, { color: theme.accent }]}>Photo</Text></Pressable>
            <Pressable onPress={() => setStrokes([])}><Text style={[styles.action, { color: theme.muted }]}>Clear</Text></Pressable>
            <Pressable onPress={finish} disabled={!strokes.length}>
              <Text style={[styles.action, { color: strokes.length ? theme.accent : theme.muted }]}>Use signature</Text>
            </Pressable>
          </View>
          {crop && (
            <View style={styles.offscreen}>
              <Svg ref={exporter} width={crop.width} height={crop.height} viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`}>
                {strokes.map((stroke, index) => (
                  <Path key={index} d={toPath(stroke)} {...strokeProps} />
                ))}
              </Svg>
            </View>
          )}
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0006' },
  sheet: { padding: 16, paddingBottom: 36, borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
  actions: { justifyContent: 'space-between' },
  action: { fontSize: 17, fontWeight: '600', padding: 8 },
  pad: { height: 200, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#ddd', overflow: 'hidden' },
  thumb: { flex: 1, maxWidth: 90, height: 48, borderRadius: 10, backgroundColor: '#fff', padding: 6 },
  thumbImage: { flex: 1, resizeMode: 'contain' },
  offscreen: { position: 'absolute', left: -10000 },
});
