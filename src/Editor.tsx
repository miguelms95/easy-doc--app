import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable,
  StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import DocRender, { type PageSize } from '../modules/doc-render';
import { DraggableItem } from './DraggableItem';
import { Glass } from './Glass';
import { SignatureSheet } from './SignatureSheet';
import { stamp, textAspect, type Item } from './stamp';
import type { Doc, Signature } from './storage';
import type { Theme } from './theme';

const GAP = 12;
const TOOLBAR_SPACE = 80;
type NewItem =
  | { kind: 'image'; base64: string; mime: 'image/png' | 'image/jpeg'; width: number; aspect: number }
  | { kind: 'text'; text: string; width: number; aspect: number }
  | { kind: 'check'; width: number; aspect: number };

function Page({ uri, index, width, height }: { uri: string; index: number; width: number; height: number }) {
  const [image, setImage] = useState<string>();
  useEffect(() => {
    let live = true;
    DocRender.renderPage(uri, index, Math.min(Math.round(width * 3), 1800))
      .then((result) => live && setImage(result))
      .catch((error) => Alert.alert('Could not show page', error.message));
    return () => {
      live = false;
    };
  }, [uri, index, width]);
  return <Image source={image ? { uri: image } : undefined} style={{ width, height, backgroundColor: '#fff' }} />;
}

export function Editor({ doc, theme, onClose }: { doc: Doc; theme: Theme; onClose: () => void }) {
  const window = useWindowDimensions();
  const width = window.width - GAP * 2;
  const [pages, setPages] = useState<PageSize[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [signing, setSigning] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const visiblePage = useRef(0);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 30 });
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) visiblePage.current = viewableItems[0].index;
  });

  useEffect(() => {
    DocRender.getPages(doc.uri)
      .then(setPages)
      .catch((error) => {
        Alert.alert('Could not open', error.message);
        onClose();
      });
  }, [doc.uri]);

  const add = (item: NewItem) => {
    const id = `${Date.now()}`;
    setItems((all) => [...all, { ...item, id, page: visiblePage.current, x: (1 - item.width) / 2, y: 0.4 + (all.length % 6) * 0.04 } as Item]);
    setSelected(id);
  };

  const addSignature = (signature: Signature) => {
    setSigning(false);
    add({ kind: 'image', base64: signature.base64, mime: signature.mime, aspect: signature.aspect, width: 0.35 });
  };

  const addText = async (text: string) => {
    setTyping(null);
    if (!text.trim()) return;
    try {
      const aspect = await textAspect(text);
      add({ kind: 'text', text, aspect, width: Math.min(0.022 * aspect, 0.9) });
    } catch {
      Alert.alert('Unsupported characters', 'Only Latin text can be added for now.');
    }
  };

  const exportPdf = async () => {
    setBusy(true);
    try {
      const bytes = await stamp(await new File(doc.uri).bytes(), items);
      const suffix = items.length ? ' (signed)' : '';
      const output = new File(Paths.cache, `${doc.name}${suffix}.pdf`);
      output.create({ overwrite: true });
      output.write(bytes);
      await Sharing.shareAsync(output.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    } catch (error) {
      Alert.alert('Export failed', (error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (!items.length) return onClose();
    Alert.alert('Discard changes?', 'Items you placed are kept only until you close the document.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };

  const button = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} style={styles.button} accessibilityRole="button">
      <Text style={[styles.buttonText, { color: theme.accent }]}>{label}</Text>
    </Pressable>
  );

  const pill = (child: React.ReactNode) => (
    <Glass fallback={theme.card} style={styles.pill}>
      {child}
    </Glass>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        {pill(button('Close', close))}
        <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>{doc.name}</Text>
        {pill(busy ? <ActivityIndicator style={styles.button} /> : button('Export', exportPdf))}
      </View>
      {!pages.length && <ActivityIndicator style={{ flex: 1 }} />}
      <FlatList
        data={pages}
        keyExtractor={(_, index) => `${index}`}
        scrollEnabled={!dragging}
        removeClippedSubviews={false}
        contentContainerStyle={{ padding: GAP, paddingBottom: TOOLBAR_SPACE, gap: GAP }}
        onViewableItemsChanged={onViewable.current}
        viewabilityConfig={viewabilityConfig.current}
        renderItem={({ item: size, index }) => {
          const height = (width * size.height) / size.width;
          return (
            <Pressable onPress={() => setSelected(null)} style={{ width, height }} accessible={false}>
              <Page uri={doc.uri} index={index} width={width} height={height} />
              {items.filter((item) => item.page === index).map((item) => (
                <DraggableItem
                  key={item.id}
                  item={item}
                  pageWidth={width}
                  pageHeight={height}
                  selected={selected === item.id}
                  accent={theme.accent}
                  onSelect={() => setSelected(item.id)}
                  onChange={(next) => setItems((all) => all.map((other) => (other.id === next.id ? next : other)))}
                  onRemove={() => setItems((all) => all.filter((other) => other.id !== item.id))}
                  onDragging={setDragging}
                />
              ))}
            </Pressable>
          );
        }}
      />
      {/* Floats over the pages, so the glass has something to refract. */}
      <Glass fallback={theme.card} style={styles.toolbar}>
        {button('Sign', () => setSigning(true))}
        {button('Text', () => setTyping(''))}
        {button('Date', () => addText(new Date().toLocaleDateString()))}
        {button('Check', () => add({ kind: 'check', width: 0.04, aspect: 1 }))}
      </Glass>

      <SignatureSheet visible={signing} theme={theme} onPick={addSignature} onClose={() => setSigning(false)} />

      <Modal visible={typing !== null} transparent animationType="fade" onRequestClose={() => setTyping(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.backdrop}>
          <Pressable style={{ flex: 1 }} onPress={() => setTyping(null)} />
          <TextInput
            autoFocus
            value={typing ?? ''}
            onChangeText={setTyping}
            onSubmitEditing={() => addText(typing ?? '')}
            returnKeyType="done"
            placeholder="Type and press done"
            placeholderTextColor={theme.muted}
            style={[styles.input, { backgroundColor: theme.card, color: theme.text }]}
          />
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  title: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  toolbar: {
    position: 'absolute', left: GAP, right: GAP, bottom: GAP,
    flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 6, borderRadius: 30,
  },
  pill: { borderRadius: 22 },
  button: { padding: 12 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: '#0006' },
  input: { fontSize: 18, padding: 18, paddingBottom: 36 },
});
