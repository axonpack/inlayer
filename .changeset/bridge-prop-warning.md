---
"@inlayer/react-native": patch
---

A debug build warns when `InlayerView` gets a new `bridge` prop after mounting, since the view keeps the bridge it was mounted with. The docs now say `bridge` and `devServerUrl` are read once.
