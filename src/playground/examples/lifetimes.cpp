// Refused: the result may refer to 'y', but only promises to be tied to 'x'.
// To fix it, give both parameters the same lifetime:
//   auto longer/(a)(const std2::string^/a x, const std2::string^/a y) safe
#feature on safety
#include <std2.h>

auto longer/(a, b)(const std2::string^/a x, const std2::string^/b y) safe
  -> const std2::string^/a {
  if (x.size() >= y.size()) return x;
  return y;
}
