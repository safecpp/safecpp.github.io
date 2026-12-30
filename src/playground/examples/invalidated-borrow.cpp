// Refused: push_back may move the elements while 'first' still refers to one.
// To fix it, print *first before the push_back.
#feature on safety
#include <std2.h>

int main() safe {
  std2::vector<int> v{};
  mut v.push_back(1);

  const int^ first = v.front();
  mut v.push_back(2);
  std2::println(*first);
}
