// A screenshot full screen, to pinch and drag (PhotoSwipe, loaded on the first tap). Used where the
// case study shows the plain image, mostly phones.
export async function openZoom(shot, opener) {
  const [{ default: PhotoSwipe }] = await Promise.all([import('photoswipe'), import('photoswipe/style.css')])
  if (!opener.isConnected) return // the case study was closed while the viewer loaded
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const viewer = new PhotoSwipe({
    dataSource: [
      { src: shot.src, width: shot.width, height: shot.height, alt: shot.alt, msrc: shot.src, element: opener },
    ],
    index: 0,
    bgOpacity: 1,
    counter: false,
    arrowKeys: false,
    showHideAnimationType: reduce ? 'none' : 'zoom',
    zoomAnimationDuration: reduce ? 0 : 333,
    // One tap goes to where the text in the screenshot can be read.
    secondaryZoomLevel: (z) => Math.min(1, Math.max(z.fit * 3, z.vFill * 0.6)),
    closeTitle: 'Close',
    zoomTitle: 'Zoom',
    errorMsg: 'The screenshot could not be loaded.',
    mainClass: 'shot-zoom',
  })
  // The phone's Back button closes the screenshot, not the case study behind it.
  let byBack = false
  const onBack = () => {
    byBack = true
    // It cannot close while it is still opening.
    if (viewer.opener.isOpen) viewer.close()
    else viewer.on('openingAnimationEnd', () => viewer.close())
  }
  viewer.on('afterInit', () => viewer.element.setAttribute('data-lenis-prevent', ''))
  viewer.on('close', () => {
    window.removeEventListener('popstate', onBack)
    if (!byBack) window.history.back()
  })
  window.history.pushState(null, '')
  window.addEventListener('popstate', onBack)
  viewer.init()
}
