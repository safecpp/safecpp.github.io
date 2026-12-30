// Refused: the thread may outlive 'count', and rc's count isn't atomic.
// To fix it, use std2::arc in place of std2::rc.
#feature on safety
#include <std2.h>

void work(std2::rc<int> shared) safe {
  std2::println(*shared);
}

int main() safe {
  std2::rc<int> shared(1);
  std2::thread t(work, cpy shared);
  t rel.join();
}
