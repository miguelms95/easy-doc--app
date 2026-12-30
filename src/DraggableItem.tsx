import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Polyline } from 'react-native-svg';
import { TEXT_SCALE, type Item } from './stamp';

type Props = {
  item: Item;
  pageWidth: number;
  pageHeight: number;
  selected: boolean;
  accent: string;
  onSelect: () => void;
  onChange: (item: Item) => void;
  onRemove: () => void;
  onDragging: (dragging: boolean) => void;
};

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0));

export function DraggableItem({ item, pageWidth, pageHeight, selected, accent, onSelect, onChange, onRemove, onDragging }: Props) {
  const start = useRef(item);
  const [move] = useState(() => ({ x: 0, y: 0 }));
  const width = item.width * pageWidth;
  const height = width / item.aspect;

  const begin = () => {
    start.current = item;
    onSelect();
    onDragging(true);
  };

  const drag = Gesture.Pan()
    .runOnJS(true)
    .hitSlop(12) // text and checkmarks are only a few points tall
    .minDistance(0)
    .onBegin(begin)
    .onUpdate((event) => {
      const from = start.current;
      move.x = clamp(from.x + event.translationX / pageWidth, 1 - from.width);
      move.y = clamp(from.y + event.translationY / pageHeight, 1 - height / pageHeight);
      onChange({ ...from, x: move.x, y: move.y });
    })
    .onFinalize(() => onDragging(false));

  const resize = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin(begin)
    .onUpdate((event) => {
      const from = start.current;
      const next = Math.min(Math.max(from.width + event.translationX / pageWidth, 0.04), 1 - from.x);
      onChange({ ...from, width: next });
    })
    .onFinalize(() => onDragging(false));

  return (
    <View style={{ position: 'absolute', left: item.x * pageWidth, top: item.y * pageHeight, width, height }}>
      <GestureDetector gesture={drag}>
        <View style={[StyleSheet.absoluteFill, styles.frame, { borderColor: selected ? accent : 'transparent' }]}>
          {item.kind === 'image' && (
            <Image source={{ uri: `data:${item.mime};base64,${item.base64}` }} style={{ width: '100%', height: '100%' }} />
          )}
          {item.kind === 'text' && (
            <Text numberOfLines={1} allowFontScaling={false} style={{ color: '#000', fontSize: height * TEXT_SCALE, width: width * 1.2 }}>
              {item.text}
            </Text>
          )}
          {item.kind === 'check' && (
            <Svg width={width} height={height} viewBox="0 0 100 100">
              <Polyline points="15,55 40,80 85,20" fill="none" stroke="#000" strokeWidth={10} strokeLinecap="round" />
            </Svg>
          )}
        </View>
      </GestureDetector>
      {selected && (
        <>
          <Pressable onPress={onRemove} hitSlop={10} style={[styles.handle, styles.remove]} accessibilityLabel="Remove">
            <Text style={styles.handleText}>×</Text>
          </Pressable>
          <GestureDetector gesture={resize}>
            <View hitSlop={10} style={[styles.handle, styles.resize, { backgroundColor: accent }]} accessibilityLabel="Resize" />
          </GestureDetector>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderWidth: 1, borderStyle: 'dashed', margin: -1 },
  handle: { position: 'absolute', width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  remove: { top: -18, left: -18, backgroundColor: '#333' },
  resize: { bottom: -14, right: -14 },
  handleText: { color: '#fff', fontSize: 15, lineHeight: 17 },
});
