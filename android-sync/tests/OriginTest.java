package it.gymjourney.sync;
public class OriginTest {
  public static void main(String[] args) {
    for(String url:new String[]{
      "https://andrea8643.github.io/gymjourney/",
      "https://andrea8643.github.io/gymjourney/index.html?x=1#oggi",
      "https://andrea8643.github.io/gymjourney/privacy.html"
    })if(!WebOrigin.trusted(url))throw new AssertionError(url);
    for(String url:new String[]{
      "http://andrea8643.github.io/gymjourney/",
      "https://andrea8643.github.io.evil.test/gymjourney/",
      "https://andrea8643.github.io@evil.test/gymjourney/",
      "https://evil.test@andrea8643.github.io/gymjourney/",
      "https://andrea8643.github.io:444/gymjourney/",
      "https://andrea8643.github.io/gymjourney/../other",
      "https://andrea8643.github.io/gymjourney/%2e%2e/other",
      "https://andrea8643.github.io/gymjourney/..",
      "https://andrea8643.github.io/not-gymjourney/",
      "file:///gymjourney/index.html",
      "javascript:alert(1)"
    })if(WebOrigin.trusted(url))throw new AssertionError(url);
    if(!WebOrigin.diary("https://andrea8643.github.io/gymjourney/index.html")||WebOrigin.diary("https://andrea8643.github.io/gymjourney/privacy.html"))throw new AssertionError("Session handoff scope");
    System.out.println("14 origin cases and diary-only session scope: PASS");
  }
}
