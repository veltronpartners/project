import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { supabase } from '../lib/supabase';
import { COLOURS } from '../constants/theme';

interface Props {
  children: React.ReactNode;
  fallbackMessage?: string;
  boundaryName?: string;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (__DEV__) {
      console.error('ErrorBoundary caught:', error, info);
    }

    // Best-effort — logging the crash must never itself throw or block the
    // fallback UI from rendering.
    supabase.auth
      .getSession()
      .then(({ data: { session } }) =>
        supabase.from('error_logs').insert({
          user_id: session?.user.id ?? null,
          boundary: this.props.boundaryName ?? 'unknown',
          message: error.message,
          stack: error.stack ?? null,
          component_stack: info.componentStack ?? null,
        })
      )
      .catch(() => {});
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOURS.bg, padding: 32 }}>
          <Text style={{ fontSize: 40, marginBottom: 16 }}>⚠️</Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: COLOURS.dark, marginBottom: 8 }}>
            Something went wrong
          </Text>
          <Text style={{ fontSize: 14, color: COLOURS.text2, textAlign: 'center', marginBottom: 24 }}>
            {this.props.fallbackMessage ?? 'This section failed to load. Your data is safe.'}
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ hasError: false })}
            style={{ backgroundColor: COLOURS.dark, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 }}
            accessibilityRole="button"
            accessibilityLabel="Try again"
          >
            <Text style={{ color: COLOURS.gold, fontWeight: '800' }}>Try again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}
