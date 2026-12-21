import unittest
import numpy as np
from seam import blend_face, cheek_support, face_plane, rim_matches


class Seam(unittest.TestCase):
    def test_rejected_photo_never_fills_hole(self):
        d = np.array([[[255., 0, 0], [0, 0, 255]]])
        m = np.full_like(d, 50)
        a = np.zeros((1, 2))
        result = blend_face(d, m, a, np.array([[1., 0]]), np.ones_like(a, bool))
        np.testing.assert_allclose(result, 50)
        with self.assertRaises(ValueError):
            blend_face(d, m, a, a, np.ones_like(a, bool))

    def test_direct_photo_preserved(self):
        d = np.arange(12).reshape(2, 2, 3)
        np.testing.assert_array_equal(blend_face(d, d*0, np.ones((2, 2)), np.zeros((2, 2)),
                                                 np.ones((2, 2), bool)), d)

    def test_wrong_surface(self):
        ix, valid = rim_matches(np.array([[.001, .02], [.001, .09]]),
                                np.array([[False, True], [False, True]]), 1.)
        self.assertEqual(ix[0], 1)
        self.assertEqual(valid.tolist(), [True, False])

    def test_rotated_cheek(self):
        z = np.linspace(0, 1, 20)
        half = np.column_stack([np.full_like(z, .3), z**2 / 10, z])
        face = np.vstack([half, half * [-1, 1, 1]])
        pairs = np.roll(np.arange(40), 20)
        self.assertIsNone(face_plane(face[:10], np.arange(10)))
        for angle in [-60, 0, 40, 60]:
            c, s = np.cos(np.radians(angle)), np.sin(np.radians(angle))
            rot = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
            v = np.array([[.34, 0, .5], [-.34, 0, .5], [-.34, 0, .5],
                          [-.34, .4, .5], [.34, .4, .5]])
            n = np.array([[1,0,0], [-1,0,0], [1,0,0], [-1,0,0], [1,0,0]])
            seen = np.array([True, False, False, False, True])
            support = cheek_support(face @ rot + 2, pairs, v @ rot + 2, n @ rot, seen, ~seen)
            np.testing.assert_allclose(support, [0, 1, 0, 0, 0])
            self.assertFalse(cheek_support(face, pairs, v, n, seen & False, ~seen).any())


if __name__ == '__main__':
    unittest.main()
