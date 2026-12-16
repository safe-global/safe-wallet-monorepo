import unittest

from scripts.cfg_management.fork_features import DEFAULT_FEATURES, fork_features


class ForkFeaturesTests(unittest.TestCase):
    def test_a_listed_fork_gets_exactly_its_flags_without_the_extra_flags_of_the_fixed_list(self):
        environ = {"TEST_CHAIN_FEATURES": "BATCHING,RELAYING", "TEST_CHAIN_EXTRA_FEATURES": "POSITIONS"}
        self.assertEqual(fork_features(environ), ["BATCHING", "RELAYING"])

    def test_a_fork_without_a_list_gets_the_fixed_list_plus_its_extra_flags_once(self):
        environ = {"TEST_CHAIN_FEATURES": "", "TEST_CHAIN_EXTRA_FEATURES": f"POSITIONS,{DEFAULT_FEATURES[0]}"}
        self.assertEqual(fork_features(environ), [*DEFAULT_FEATURES, "POSITIONS"])

    def test_a_fork_without_variables_gets_the_fixed_list(self):
        self.assertEqual(fork_features({}), DEFAULT_FEATURES)


if __name__ == "__main__":
    unittest.main()
