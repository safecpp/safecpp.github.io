// A first program. Change it: every edit is checked in your browser.
#feature on safety
#include <std2.h>

int total_length(const std2::vector<std2::string>^ names) safe {
  int total = 0;
  for (const std2::string^ name : *names)
    total += name.size();
  return total;
}

int main() safe {
  std2::vector<std2::string> names{};
  mut names.push_back(std2::string("Ada"));
  mut names.push_back(std2::string("Grace"));
  std2::println("{} names, {} letters", names.size(), total_length(names));
}
