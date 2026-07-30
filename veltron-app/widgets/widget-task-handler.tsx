import type { WidgetTaskHandler } from 'react-native-android-widget';
import { File, Paths } from 'expo-file-system';
import { VeltronWidget } from './VeltronWidget';
import type { WidgetData } from '../lib/widgetData';

const PLACEHOLDER: WidgetData = { name: 'Staff', clockedIn: false, unreadCount: 0, streakCurrent: 0, nextTask: null };

function readWidgetData(): WidgetData {
  try {
    const file = new File(Paths.document, 'widget-data.json');
    if (!file.exists) return PLACEHOLDER;
    return JSON.parse(file.textSync()) as WidgetData;
  } catch {
    return PLACEHOLDER;
  }
}

export const widgetTaskHandler: WidgetTaskHandler = async (props) => {
  const data = readWidgetData();

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(<VeltronWidget data={data} />);
      break;
    case 'WIDGET_DELETED':
    case 'WIDGET_CLICK':
    default:
      break;
  }
};
