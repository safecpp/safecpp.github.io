// Refused: 's' no longer has a value after 'rel' moves it out.
// To fix it, copy instead: std2::string t = cpy s;
#feature on safety
#include <std2.h>

int main() safe {
  std2::string s("hello");
  std2::string t = rel s;
  std2::println(s.str());
  std2::println(t.str());
}
