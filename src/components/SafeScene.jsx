import { Component } from 'react'

// Around the 3D scenes, which are only decoration: if one fails (its file can't be loaded, or the browser
// takes the canvas away while it is being set up), it is left out and the page carries on. Without this,
// React removes the whole page.
export default class SafeScene extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFail()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
