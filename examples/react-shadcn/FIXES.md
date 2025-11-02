# Blur Fix for Chrome Extension Popup

## Problem
Chrome extension popups can appear blurry on high DPI (Retina) displays due to:
1. Subpixel rendering issues
2. Fixed pixel widths not being multiples of device pixel ratio
3. Missing font smoothing and transform hints

## Solutions Applied

### 1. CSS Fixes (assets/tailwind.css)
```css
html {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

body {
  margin: 0;
  padding: 0;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  transform: translateZ(0);
  -webkit-transform: translateZ(0);
}

img {
  image-rendering: auto;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
}
```

**Why this works:**
- `antialiased` font smoothing prevents blurry text on retina displays
- `transform: translateZ(0)` forces GPU acceleration and fixes subpixel issues
- `backface-visibility: hidden` prevents rendering glitches on images

### 2. HTML Meta Tags (entrypoints/popup/index.html)
```html
<meta name="viewport"
      content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
```

**Why this works:**
- Locks the viewport scale to 1.0
- Prevents zoom-related blur
- Ensures 1:1 pixel mapping

### 3. Container Overflow Prevention
```html
<style>
  html, body {
    overflow: hidden;
    width: 100%;
    height: 100%;
  }
  #root {
    width: 100%;
    height: 100%;
  }
</style>
```

**Why this works:**
- Prevents scrollbars that can cause subpixel misalignment
- Ensures clean container boundaries

### 4. Optimal Width (App.tsx)
Changed from `w-[450px]` to `w-[400px]`

**Why this works:**
- 400px is a cleaner multiple for common DPRs (2x = 800px, 3x = 1200px)
- Even numbers divide better across different pixel ratios
- Reduces subpixel rendering artifacts

## Testing

After applying these fixes:

1. **Rebuild the extension:**
   ```bash
   bun run build
   ```

2. **Reload the extension in Chrome:**
   - Go to `chrome://extensions/`
   - Click reload button on your extension

3. **Test on different displays:**
   - Standard 1x display (should look normal)
   - Retina 2x display (should be crisp)
   - 4K 3x display (should be sharp)

## Additional Tips

If you still see blur:

### Check Device Pixel Ratio
```javascript
console.log(window.devicePixelRatio);
```

- 1.0 = Standard display
- 2.0 = Retina display
- 3.0 = 4K display

### Use Even Dimensions
Avoid: `w-[375px]`, `w-[425px]`, `w-[350px]`
Prefer: `w-[400px]`, `w-[480px]`, `w-[320px]`

### Avoid Fractional Transforms
```css
/* Bad */
transform: scale(0.95);
transform: translateX(2.5px);

/* Good */
transform: scale(1);
transform: translateX(2px);
```

### Check Image Sizes
Ensure screenshot thumbnails are sized appropriately:
```tsx
// In App.tsx - thumbnail is w-20 h-20 (80x80px)
// On 2x display, this becomes 160x160 actual pixels
// Make sure source images are at least this size
```

## Browser-Specific Notes

### Chrome/Edge
- Best support for these CSS fixes
- `transform: translateZ(0)` works perfectly

### Firefox
- May require different font smoothing
- Check `-moz-osx-font-smoothing: grayscale`

### Safari (if supporting Safari extensions)
- Use `-webkit-font-smoothing: antialiased`
- Test on actual macOS devices

## Performance Impact

These fixes have minimal performance impact:
- `transform: translateZ(0)` enables GPU acceleration (good!)
- Font smoothing is a rendering hint (no cost)
- `backface-visibility` is a hint for 3D transforms (negligible)

## References

- [Chrome Extension Documentation](https://developer.chrome.com/docs/extensions/)
- [CSS Rendering Optimization](https://developer.mozilla.org/en-US/docs/Web/Performance/CSS_performance)
- [High DPI Web Development](https://developers.google.com/web/fundamentals/design-and-ux/responsive/images)
