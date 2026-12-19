package dev.javalab.web;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class Auth {
    private Auth() {}

    /** Id of the authenticated user (set by JwtFilter). */
    public static long uid() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !(a.getPrincipal() instanceof Long id)) throw new ApiException(401, "Please sign in");
        return id;
    }
}
