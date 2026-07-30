import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

// Must match the App Group in targets/widget/expo-target.config.js and the
// group the widget's Swift code reads from (see VeltronWidget.swift).
const WIDGET_APP_GROUP = 'group.com.veltronpartners.app.widget';
const WIDGET_FILE_NAME = 'widget-data.json';

export interface WidgetData {
  name: string;
  clockedIn: boolean;
  unreadCount: number;
  streakCurrent: number;
  nextTask: string | null;
}

export async function writeWidgetData(data: WidgetData): Promise<void> {
  try {
    // Paths.appleSharedContainers gives real access to the iOS App Group
    // container a WidgetKit extension can read — Paths.document is each
    // target's own private sandbox and is NOT visible to the widget.
    const directory = Platform.OS === 'ios' ? Paths.appleSharedContainers[WIDGET_APP_GROUP] ?? Paths.document : Paths.document;
    const file = new File(directory, WIDGET_FILE_NAME);
    file.create({ overwrite: true });
    file.write(JSON.stringify(data));
  } catch {
    // Widget data is best-effort — never let this break the Home screen.
  }
}
