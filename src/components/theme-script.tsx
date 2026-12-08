/** Applies the saved colour theme before the page paints, so there is no flash. Dark is the default. */
const script = `(function(){try{var s=localStorage.getItem('clinic-theme');var t=s==='light'||s==='dark'?s:'dark';document.documentElement.classList.toggle('dark',t==='dark');document.documentElement.dataset.theme=t;}catch(e){document.documentElement.classList.add('dark');}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
