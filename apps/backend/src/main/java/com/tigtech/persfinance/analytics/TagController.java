package com.tigtech.persfinance.analytics;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.analytics.api.TagService;
import com.tigtech.persfinance.identity.application.UserService;
import com.tigtech.persfinance.analytics.api.CreateTagRequest;
import com.tigtech.persfinance.analytics.api.TagResponse;
import com.tigtech.persfinance.analytics.api.UpdateTagRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/tags")
@RequiredArgsConstructor
@Tag(name = "Tags", description = "Tag management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class TagController {

    private final TagService tagService;
    private final UserService userService;

    @GetMapping
    @Operation(summary = "List tags for environment")
    public List<TagResponse> listTags(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return tagService.listTags(environmentId, user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create tag")
    public TagResponse createTag(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateTagRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return tagService.createTag(environmentId, user, request);
    }

    @PutMapping("/{tagId}")
    @Operation(summary = "Update tag")
    public TagResponse updateTag(
            @PathVariable UUID environmentId,
            @PathVariable String tagId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody UpdateTagRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return tagService.updateTag(environmentId, tagId, user, request);
    }

    @DeleteMapping("/{tagId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete tag")
    public void deleteTag(
            @PathVariable UUID environmentId,
            @PathVariable String tagId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        tagService.deleteTag(environmentId, tagId, user);
    }
}
