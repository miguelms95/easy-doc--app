import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import DocRender from './modules/doc-render';
import { Editor } from './src/Editor';
import { Glass } from './src/Glass';
import { importDocument, readNames, recentDocuments, saveName, type Doc } from './src/storage';
import { useTheme } from './src/theme';

const TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export default function App() {
  const theme = useTheme();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [recent, setRecent] = useState<Doc[]>([]);
  const [busy, setBusy] = useState(false);
  const incoming = Linking.useURL();

  useEffect(() => {
    if (!doc) readNames().then((names) => setRecent(recentDocuments(names)));
  }, [doc]);

  const open = async (uri: string, name: string) => {
    setBusy(true);
    try {
      const imported = await importDocument(uri, name);
      await saveName(imported);
      setDoc(imported);
    } catch (error) {
      Alert.alert('Could not open', (error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Files sent from other apps with "Open with".
  useEffect(() => {
    if (!incoming || !/^(file|content):/.test(incoming)) return;
    const fallback = decodeURIComponent(incoming.split('/').pop() ?? 'Document');
    // content:// addresses often end in a number, so ask Android for the real name.
    const name = incoming.startsWith('content:') ? DocRender.displayName(incoming) : Promise.resolve(null);
    name.catch(() => null).then((found) => open(incoming, found ?? fallback));
  }, [incoming]);

  const pick = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: TYPES, copyToCacheDirectory: true });
    const asset = result.assets?.[0];
    if (asset) await open(asset.uri, asset.name);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
          <StatusBar style="auto" />
          {doc ? (
            <Editor key={doc.uri} doc={doc} theme={theme} onClose={() => setDoc(null)} />
          ) : (
            <View style={styles.home}>
              <Text style={[styles.heading, { color: theme.text }]}>Easy Doc</Text>
              <FlatList
                data={recent}
                keyExtractor={(item) => item.uri}
                contentContainerStyle={{ gap: 8 }}
                ListEmptyComponent={<Text style={{ color: theme.muted }}>Open a PDF or Word file to sign or fill it.</Text>}
                renderItem={({ item }) => (
                  <Pressable onPress={() => setDoc(item)} style={[styles.row, { backgroundColor: theme.card }]}>
                    <Text numberOfLines={1} style={{ color: theme.text, fontSize: 16 }}>{item.name}</Text>
                  </Pressable>
                )}
              />
              <Glass fallback={theme.accent} tint={theme.accent} style={styles.openShape}>
                <Pressable onPress={pick} disabled={busy} style={styles.open} accessibilityRole="button">
                  {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.openText}>Open</Text>}
                </Pressable>
              </Glass>
            </View>
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  home: { flex: 1, padding: 20, gap: 16 },
  heading: { fontSize: 34, fontWeight: '700' },
  row: { padding: 16, borderRadius: 12 },
  openShape: { borderRadius: 28 },
  open: { padding: 17, alignItems: 'center' },
  openText: { color: '#fff', fontSize: 17, fontWeight: '600' },
});
