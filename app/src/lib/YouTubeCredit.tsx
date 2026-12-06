/** YouTube's credit, for the sources line of any page that links its videos: its API policies ask for the source to
 * be clear and for links to its terms and Google's privacy policy. /privacy/ has the rest. */
export function YouTubeCredit() {
  return <>Video links, titles and pictures come from YouTube
    (<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">Terms of Service</a>,{" "}
    <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>).</>;
}
