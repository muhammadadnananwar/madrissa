import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Empty } from './basics';

/** A fault in one screen shows this in its place; the rest of the app keeps working. */
export class Boundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.box}>
        <Empty icon="alert" text="This screen could not be shown. Try again, or use the web portal." />
        <Button title="Try again" kind="secondary" onPress={() => this.setState({ failed: false })} />
      </View>
    );
  }
}

const styles = StyleSheet.create({ box: { padding: 24 } });
