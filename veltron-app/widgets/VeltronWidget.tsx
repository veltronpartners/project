import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { COLOURS } from '../constants/theme';
import type { WidgetData } from '../lib/widgetData';

// react-native-android-widget's ColorProp is a narrow hex-literal template
// type, not a plain string — COLOURS' values are typed as string, so they
// need re-asserting to the literal form here.
const DARK = COLOURS.dark as `#${string}`;
const GOLD = COLOURS.gold as `#${string}`;
const GREEN = COLOURS.green as `#${string}`;
const TEXT3 = COLOURS.text3 as `#${string}`;
const WHITE = '#FFFFFF' as const;

interface VeltronWidgetProps {
  data: WidgetData;
}

export function VeltronWidget({ data }: VeltronWidgetProps) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: DARK,
        borderRadius: 16,
        padding: 12,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
      clickAction="OPEN_APP"
    >
      <TextWidget text="VELTRON" style={{ color: GOLD, fontSize: 10, fontWeight: 'bold', letterSpacing: 1 }} />

      <TextWidget text={data.name} style={{ color: WHITE, fontSize: 15, fontWeight: 'bold' }} />

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget
          style={{
            height: 8,
            width: 8,
            borderRadius: 4,
            backgroundColor: data.clockedIn ? GREEN : TEXT3,
            marginRight: 6,
          }}
        />
        <TextWidget text={data.clockedIn ? 'Clocked in' : 'Not clocked in'} style={{ color: WHITE, fontSize: 11 }} />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
        {data.unreadCount > 0 && (
          <TextWidget
            text={`${data.unreadCount} unread`}
            style={{
              color: DARK,
              backgroundColor: GOLD,
              fontSize: 11,
              fontWeight: 'bold',
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 6,
              marginRight: 10,
            }}
          />
        )}
        <TextWidget text={`🔥 ${data.streakCurrent}`} style={{ color: WHITE, fontSize: 11 }} />
      </FlexWidget>

      {data.nextTask && (
        <TextWidget
          text={data.nextTask}
          style={{ color: WHITE, fontSize: 12, marginTop: 4 }}
          maxLines={2}
        />
      )}
    </FlexWidget>
  );
}
