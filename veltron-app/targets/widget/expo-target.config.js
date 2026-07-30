// Config for @bacons/apple-targets — declares this directory as a WidgetKit
// extension target. Verify against the installed package's current README
// before running `expo prebuild`; this couldn't be built/tested in this
// environment (no macOS/Xcode available), so treat the exact option names
// here as a starting point, not a guarantee.
/** @type {import('@bacons/apple-targets').Config} */
module.exports = {
  type: 'widget',
  name: 'VeltronWidget',
  // Shared storage between the main app and the widget — home.tsx writes
  // widget-data.json into this App Group's shared container.
  entitlements: {
    'com.apple.security.application-groups': ['group.com.veltronpartners.app.widget'],
  },
};
